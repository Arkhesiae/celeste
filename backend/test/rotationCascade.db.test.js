/**
 * Changement de tour de service et demandes : les vacations acceptées en échange suivent le nouveau tour (la permutation reste
 * possible), et ce que la cascade de demandes chaînées annule est annoncé par l'aperçu, compté, et ses deux personnes sont
 * prévenues, quel que soit l'ordre dans lequel les deux demandes ont été publiées.
 *
 *   node --test backend/test/rotationCascade.db.test.js
 *
 * Nécessite un MongoDB local en replica set (TEST_ROTATION_CASCADE_MONGO_URI, par défaut
 * mongodb://127.0.0.1:27017/celeste_test_rotation_cascade), supprimé à la fin. Sans MongoDB joignable, les tests sont ignorés.
 */
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { Temporal } from '@js-temporal/polyfill';
import Center from '../models/Center.js';
import Team from '../models/Team.js';
import Shift from '../models/Shift.js';
import Rotation from '../models/Rotation.js';
import User from '../models/User.js';
import '../models/Variation.js';
import Demand from '../models/Demand.js';
import { createDemand } from '../services/demand/demand.creation.js';
import { acceptDemand, swapShifts } from '../services/demand/demand.accept.js';
import { updateActivationDate } from '../services/rotation/rotation.activation.js';
import { computeUserShifts } from '../services/planning/planning.userShifts.js';
import { findStaleAcceptedSwitches } from '../scripts/checkAcceptedSwitches.js';

process.env.NODE_ENV = 'test';
delete process.env.MAIL_SERVICE;

const URI = process.env.TEST_ROTATION_CASCADE_MONGO_URI || 'mongodb://127.0.0.1:27017/celeste_test_rotation_cascade';
let available = false;
const [realLog, realError] = [console.log, console.error];
let logged = [];

before(async () => {
  if (!/test/i.test(new URL(URI).pathname))
    throw new Error(`TEST_ROTATION_CASCADE_MONGO_URI doit viser une base de test : ${URI}`);
  try {
    await mongoose.connect(URI, { serverSelectionTimeoutMS: 2500 });
    await mongoose.connection.dropDatabase();
    available = true;
  } catch {
    available = false;
  }
  console.log = (...args) => logged.push(args.map(String).join(' '));
  console.error = () => {};
});

after(async () => {
  [console.log, console.error] = [realLog, realError];
  if (available) await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

const today = Temporal.Now.plainDateISO('Europe/Paris');
const day = (offset) => today.add({ days: offset }).toString();
const utc = (key) => new Date(`${key}T00:00:00Z`);
// Les mails partent après la réponse, sans être attendus
const mailsSettle = () => new Promise((resolve) => setTimeout(resolve, 1500));

/** Les mails simulés : « destinataire : sujet », sans l'annonce générale du nouveau tour */
const demandMails = () =>
  logged
    .flatMap((line) => {
      const found = line.match(/^📪 Mail simulé[^:]*: à (.+?) — (.+)$/);
      if (!found || found[2].startsWith('Nouveau tour de service')) return [];
      const subject = /désisté/.test(found[2]) ? 'désistement' : /annulée/.test(found[2]) ? 'annulation' : found[2];
      return found[1].split(', ').map((address) => `${address.split('@')[0]} : ${subject}`);
    })
    .sort();

/**
 * Trois vacations J, S, N ; amy tient J, ben S, cleo N le jour des demandes. Un second tour, de même longueur, transforme en repos
 * les vacations de `rests`. Deux demandes hybrides chaînées, la seconde dépendant de la première (ben cède S, amy la reprend) :
 *  - `first` publiée avant : amy repropose la S reçue, cleo la prend (dépendance posée à la publication) ;
 *  - sinon cleo avait publié N avant, et amy l'accepte en cédant la S reçue (dépendance posée à l'acceptation).
 */
async function setupWorld(rests) {
  await mongoose.connection.dropDatabase();
  await Promise.all(Object.values(mongoose.connection.models).map((model) => model.createCollection().catch(() => {})));
  const center = await Center.create({
    name: 'RC',
    OACI: new mongoose.Types.ObjectId().toString().slice(-8),
    type: 'app',
    timeZone: 'Europe/Paris',
    cycleAnchorDay: day(-10),
  });
  const worked = (name, order) =>
    Shift.create({ name, order, type: 'work', default: { startTime: '08:00', endTime: '16:00', points: 0 } });
  const rest = (name, order) =>
    Shift.create({ name, order, type: 'rest', default: { startTime: null, endTime: null, points: 0 } });
  const [J, S, N] = [await worked('J', 0), await worked('S', 1), await worked('N', 2)];
  await Rotation.create({ name: 'old', centerId: center._id, days: [J._id, S._id, N._id], activationDays: [day(-10)] });
  const next = [];
  for (const [order, name] of ['J', 'S', 'N'].entries())
    next.push(await (rests.includes(name) ? rest : worked)(`${name}2`, order));
  const newRotation = await Rotation.create({
    name: 'new',
    centerId: center._id,
    days: next.map((shift) => shift._id),
    activationDays: [],
  });

  const teams = [];
  for (let offset = 0; offset < 3; offset++) {
    teams.push(
      await Team.create({
        name: `T${offset}`,
        center: center._id,
        cycleOffset: offset,
        cycleStartDate: utc(day(-10 + offset)),
      }),
    );
  }
  const make = (name, team) =>
    User.create({
      name,
      lastName: 'T',
      email: `${name}@chain.fr`,
      password: 'x'.repeat(20),
      registrationStatus: 'verified',
      centerId: center._id,
      points: 100,
      teams: [{ teamId: team._id, fromDay: day(-100), toDay: null }],
    });
  const teamOn = {};
  for (const team of teams) {
    const probe = await make(`probe${team.name}`, team);
    teamOn[(await computeUserShifts([day(2)], probe._id))[0].shiftData.shift.name] = team;
    await probe.deleteOne();
  }
  const [amy, ben, cleo] = [await make('amy', teamOn.J), await make('ben', teamOn.S), await make('cleo', teamOn.N)];
  return { center, J, S, N, rest, worked, newRotation, amy, ben, cleo };
}

async function chain(rests, { parentPublishedFirst = true } = {}) {
  const { J, S, N, newRotation, amy, ben, cleo } = await setupWorld(rests);

  const publish = (poster, wanted) =>
    createDemand({
      posterId: poster._id,
      posterShift: { date: day(2) },
      points: 0,
      isTrueSwitch: false,
      acceptedSwitches: [{ shift: wanted._id, points: 0 }],
    });
  const swap = (demand, user) => swapShifts(String(demand._id), String(user._id), { confirmed: true });
  let parent, child;
  if (parentPublishedFirst) {
    parent = await publish(ben, J);
    await swap(parent, amy);
    child = await publish(amy, N);
    await swap(child, cleo);
  } else {
    child = await publish(cleo, S);
    parent = await publish(ben, J);
    await swap(parent, amy);
    await swap(child, amy);
  }
  assert.deepEqual((await Demand.findById(child._id)).dependsOn.map(String), [String(parent._id)]);
  await mailsSettle();

  const change = (confirmed) => updateActivationDate('add', String(newRotation._id), day(1), confirmed);
  const apply = async () => {
    logged = [];
    const result = await change(true);
    await mailsSettle();
    return result;
  };
  const statuses = async () => [(await Demand.findById(parent._id)).status, (await Demand.findById(child._id)).status];
  return { change, apply, statuses };
}

const childCancelledWith = (counterpart) =>
  [`amy : annulation`, `${counterpart} : annulation`, 'ben : désistement'].sort();

for (const [title, parentPublishedFirst, counterpart] of [
  ['the dependency was set at publication', true, 'cleo'],
  ['the dependent demand is the older one', false, 'cleo'],
]) {
  test(`a reopened demand cancels its dependent one: announced, counted and mailed (${title})`, async (t) => {
    if (!available) return t.skip('MongoDB indisponible');
    const world = await chain(['J'], { parentPublishedFirst });
    const preview = await world.change(false);
    assert.equal(preview.message, 'Cette activation affectera 2 demande(s), dont 1 seront annulée(s) automatiquement');
    assert.deepEqual(
      preview.changes[0].impact.map((item) => item.action),
      ['cancel', 'withdraw'],
    );

    const result = await world.apply();
    assert.equal(result.message, "Date d'activation ajoutée - 1 demandes converties - 1 demandes annulées");
    assert.deepEqual(await world.statuses(), ['open', 'system-cancelled']);
    assert.deepEqual(demandMails(), childCancelledWith(counterpart));
  });
}

test('both demands of a chain losing their offered shift: the change applies, the dependent one is cancelled', async (t) => {
  if (!available) return t.skip('MongoDB indisponible');
  const world = await chain(['J', 'N']);
  const result = await world.apply();
  assert.equal(result.message, "Date d'activation ajoutée - 1 demandes converties - 1 demandes annulées");
  assert.deepEqual(await world.statuses(), ['open', 'system-cancelled']);
  assert.deepEqual(demandMails(), childCancelledWith('cleo'));
});

test('a cancelled demand cancels an older dependent one without reopening it first: both of its people are told', async (t) => {
  if (!available) return t.skip('MongoDB indisponible');
  // S devient un repos : la première perd la vacation proposée (annulée) ; dans la plus ancienne, c'est la vacation cédée par amy
  const world = await chain(['S'], { parentPublishedFirst: false });
  const result = await world.apply();
  assert.equal(result.message, "Date d'activation ajoutée - 2 demandes annulées");
  assert.deepEqual(await world.statuses(), ['system-cancelled', 'system-cancelled']);
  assert.deepEqual(demandMails(), ['amy : annulation', 'amy : annulation', 'ben : annulation', 'cleo : annulation']);
});

// ── Les vacations acceptées en échange suivent le nouveau tour ───────────────

const acceptedOf = async (demand) =>
  (await Demand.findById(demand._id).lean()).acceptedSwitches.map((offer) => String(offer.shift));
const activate = (rotation, offset) => updateActivationDate('add', String(rotation._id), day(offset), true);
/** ben (S) cherche à échanger contre J ou N */
const benOffers = ({ J, N, ben }, { hybrid = false } = {}) =>
  createDemand({
    posterId: ben._id,
    posterShift: { date: day(2) },
    points: 0,
    isTrueSwitch: !hybrid,
    acceptedSwitches: [
      { shift: J._id, points: 1 },
      { shift: N._id, points: 2 },
    ],
  });

for (const [kind, hybrid] of [
  ['switch', false],
  ['hybrid', true],
]) {
  test(`every shift stays worked: the accepted shifts of a ${kind} move to the new rotation and the exchange still works`, async (t) => {
    if (!available) return t.skip('MongoDB indisponible');
    const world = await setupWorld([]);
    const [newJ, , newN] = world.newRotation.days.map(String);
    const demand = await benOffers(world, { hybrid });
    const preview = await updateActivationDate('add', String(world.newRotation._id), day(1), false);
    assert.deepEqual(
      preview.changes[0].impact.map((item) => item.action),
      ['convert'],
    );

    await activate(world.newRotation, 1);
    assert.deepEqual(await acceptedOf(demand), [newJ, newN]);
    const stored = await Demand.findById(demand._id).lean();
    assert.deepEqual(
      [stored.type, stored.acceptedSwitches.map((offer) => offer.points)],
      [kind, [1, 2]],
      'same kind, same points',
    );

    await swapShifts(String(demand._id), String(world.amy._id), { confirmed: true });
    assert.equal((await Demand.findById(demand._id)).status, 'accepted');
    await mailsSettle();
  });
}

test('a second rotation change still follows the accepted shifts: the swap is kept, not cancelled', async (t) => {
  if (!available) return t.skip('MongoDB indisponible');
  const world = await setupWorld([]);
  const demand = await benOffers(world);
  const third = [];
  for (const [order, name] of ['J3', 'S3', 'N3'].entries()) third.push(await world.worked(name, order));
  const thirdRotation = await Rotation.create({
    name: 'third',
    centerId: world.center._id,
    days: third.map((shift) => shift._id),
    activationDays: [],
  });

  await activate(world.newRotation, 1);
  const result = await activate(thirdRotation, 2);
  assert.equal(result.message, "Date d'activation ajoutée - 1 demandes converties");
  assert.equal((await Demand.findById(demand._id)).status, 'open');
  assert.deepEqual(await acceptedOf(demand), [String(third[0]._id), String(third[2]._id)]);
  await swapShifts(String(demand._id), String(world.amy._id), { confirmed: true });
  await mailsSettle();
});

test('a shift that becomes a rest leaves the list; the others still move', async (t) => {
  if (!available) return t.skip('MongoDB indisponible');
  const world = await setupWorld(['N']);
  const demand = await benOffers(world);
  await activate(world.newRotation, 1);
  assert.deepEqual(await acceptedOf(demand), [String(world.newRotation.days[0])]);
  await mailsSettle();
});

test('the read-only check finds a demand left with the old shifts, names their successors and writes nothing', async (t) => {
  if (!available) return t.skip('MongoDB indisponible');
  const world = await setupWorld([]);
  const demand = await benOffers(world);
  await activate(world.newRotation, 1);
  assert.deepEqual(await findStaleAcceptedSwitches(), [], 'a converted demand is not flagged');

  // L'état que laissait l'ancien code : la vacation proposée convertie, les acceptées avec les anciens ids
  await Demand.updateOne(
    { _id: demand._id },
    { 'acceptedSwitches.0.shift': world.J._id, 'acceptedSwitches.1.shift': world.N._id },
  );
  const stored = await Demand.collection.findOne({ _id: demand._id });
  const [row, ...others] = await findStaleAcceptedSwitches();
  assert.deepEqual([others.length, row.demandId, row.type, row.status], [0, String(demand._id), 'switch', 'open']);
  assert.deepEqual(row.stale, [
    { shift: String(world.J._id), successor: String(world.newRotation.days[0]) },
    { shift: String(world.N._id), successor: String(world.newRotation.days[2]) },
  ]);
  assert.deepEqual(await Demand.collection.findOne({ _id: demand._id }), stored);
  await mailsSettle();
});

// ── L'aperçu dit, demande par demande, ce que le changement fera ─────────────

const previewImpact = async (world) =>
  (await updateActivationDate('add', String(world.newRotation._id), day(1), false)).changes[0].impact;
const summary = (item) => [
  item.action,
  item.cascade,
  item.reason,
  item.poster,
  item.accepter,
  item.transfers.map((transfer) => transfer.amount),
];

test('the preview names every impacted demand: reopened, then the dependent one cancelled by cascade', async (t) => {
  if (!available) return t.skip('MongoDB indisponible');
  const world = await chain(['J']);
  const [change] = (await world.change(false)).changes;
  assert.deepEqual(change.impact.map(summary), [
    ['cancel', true, 'depends_on_cancelled_demand', 'amy T', 'cleo T', []],
    ['withdraw', false, 'accepter_shift_became_rest', 'ben T', 'amy T', []],
  ]);
  assert.deepEqual(
    change.impact.map((item) => [item.date, item.status]),
    [
      [day(2), 'accepted'],
      [day(2), 'accepted'],
    ],
  );
});

test('the preview shows a cancelled demand with why, and the point transfer cancelled with it', async (t) => {
  if (!available) return t.skip('MongoDB indisponible');
  const world = await setupWorld(['S']); // la vacation proposée par ben devient un repos
  const demand = await createDemand({
    posterId: world.ben._id,
    posterShift: { date: day(2) },
    points: 5,
    acceptedSwitches: [],
  });
  await acceptDemand(String(demand._id), String(world.amy._id), { confirmed: true });
  assert.deepEqual((await previewImpact(world)).map(summary), [
    ['cancel', false, 'poster_shift_became_rest', 'ben T', 'amy T', [5]],
  ]);
  assert.equal((await Demand.findById(demand._id)).status, 'accepted', 'a preview writes nothing');
  await mailsSettle();
});

test('the preview shows converted demands, the exchange options they lose and a hybrid left with replacement only', async (t) => {
  if (!available) return t.skip('MongoDB indisponible');
  const some = await setupWorld(['N']);
  await benOffers(some);
  const [kept] = await previewImpact(some);
  assert.deepEqual(
    [kept.action, kept.reason, kept.lostSwitches, kept.becomesSubstitution],
    ['convert', null, 1, undefined],
  );

  const all = await setupWorld(['J', 'N']);
  await benOffers(all, { hybrid: true });
  const [downgraded] = await previewImpact(all);
  assert.deepEqual([downgraded.action, downgraded.lostSwitches, downgraded.becomesSubstitution], ['convert', 2, true]);

  const unchanged = await setupWorld([]);
  await benOffers(unchanged);
  const [converted] = await previewImpact(unchanged);
  assert.deepEqual(
    [converted.action, converted.lostSwitches, converted.poster, converted.accepter],
    ['convert', undefined, 'ben T', null],
  );
  await mailsSettle();
});
