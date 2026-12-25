/**
 * Acceptation d'une demande : ce qui est refusé (demande périmée, jour passé, autre centre), ce qui est seulement signalé (vacation
 * déjà tenue, points, règle de travail, entrée posée, dispo) et le jour proposé qui ne se modifie plus.
 *
 *   node --test backend/test/demandAccept.db.test.js
 *
 * Nécessite un MongoDB local en replica set (TEST_DEMAND_ACCEPT_MONGO_URI, par défaut
 * mongodb://127.0.0.1:27017/celeste_test_demand_accept), supprimé à la fin. Sans MongoDB joignable, les tests sont ignorés.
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
import PointTransfer from '../models/PointTransfer.js';
import { Assignment, Modification } from '../models/CalendarEntry.js';
import { createDemand } from '../services/demand/demand.creation.js';
import { acceptDemand, swapShifts } from '../services/demand/demand.accept.js';
import { withdrawFromDemand } from '../services/demand/demand.withdraw.js';
import { getWorkCheck } from '../services/user/user.workCheck.js';
import { cancelDemand } from '../services/demand/demand.cancel.js';
import { isPastDemand, pastDemandFilter, upcomingDemandFilter } from '../services/demand/demand.past.js';
import { registerEntry } from '../services/calendarEntry/calendarEntry.register.js';
import { deleteAssignment, restoreInitialShift } from '../services/calendarEntry/calendarEntry.cancel.js';
import { computeUserShifts } from '../services/planning/planning.userShifts.js';

const URI = process.env.TEST_DEMAND_ACCEPT_MONGO_URI || 'mongodb://127.0.0.1:27017/celeste_test_demand_accept';
let available = false;
const today = Temporal.Now.plainDateISO('Europe/Paris');
const day = (offset) => today.add({ days: offset }).toString();
const utc = (key) => new Date(`${key}T00:00:00Z`);
const realLog = console.log;

before(async () => {
  if (!/test/i.test(new URL(URI).pathname))
    throw new Error(`TEST_DEMAND_ACCEPT_MONGO_URI doit viser une base de test : ${URI}`);
  try {
    await mongoose.connect(URI, { serverSelectionTimeoutMS: 2500 });
    await mongoose.connection.dropDatabase();
    await Promise.all(
      Object.values(mongoose.connection.models).map((model) => model.createCollection().catch(() => {})),
    );
    available = true;
  } catch {
    available = false;
  }
  console.log = () => {}; // les mails simulés
});

after(async () => {
  console.log = realLog;
  if (available) await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

let counter = 0;
/**
 * Rotation de deux jours (J de 07:00 à 19:00, repos), en place depuis 10 jours : l'équipe `even` travaille les jours pairs à partir
 * d'aujourd'hui, `odd` les jours impairs.
 */
async function setup() {
  const center = await Center.create({
    name: 'ACC',
    OACI: new mongoose.Types.ObjectId().toString().slice(-8),
    type: 'app',
    timeZone: 'Europe/Paris',
    cycleAnchorDay: day(-10),
  });
  const J = await Shift.create({
    name: 'J',
    order: 0,
    type: 'work',
    default: { startTime: '07:00', endTime: '19:00', points: 10 },
  });
  const R = await Shift.create({
    name: 'R',
    order: 1,
    type: 'rest',
    default: { startTime: null, endTime: null, points: 0 },
  });
  await Rotation.create({ name: 'rot', centerId: center._id, days: [J._id, R._id], activationDays: [day(-10)] });
  const even = await Team.create({ name: 'even', center: center._id, cycleOffset: 0, cycleStartDate: utc(day(-10)) });
  const odd = await Team.create({ name: 'odd', center: center._id, cycleOffset: 1, cycleStartDate: utc(day(-9)) });
  const user = (team, extra = {}) => {
    counter += 1;
    return User.create({
      name: `u${counter}`,
      lastName: 'T',
      email: `acc${counter}@x.fr`,
      password: 'x'.repeat(20),
      registrationStatus: 'verified',
      centerId: center._id,
      points: 100,
      teams: [{ teamId: team._id, fromDay: day(-100), toDay: null }],
      ...extra,
    });
  };
  const post = (poster, offset) =>
    createDemand({ posterId: poster._id, posterShift: { date: day(offset) }, points: 0, acceptedSwitches: [] });
  return { center, J, R, even, odd, user, post };
}

/** Déplace le jour d'une demande déjà publiée : la publication refuse un jour passé */
const moveDemand = (demand, offset) => Demand.updateOne({ _id: demand._id }, { 'posterShift.day': day(offset) });

const refused = (demand, user, code) =>
  assert.rejects(
    acceptDemand(String(demand._id), String(user._id), { confirmed: true }),
    (error) => error.code === code,
    code,
  );
const stillOpen = async (demand) => assert.equal((await Demand.findById(demand._id)).status, 'open');

test('a demand that is no longer true cannot be accepted', async (t) => {
  if (!available) return t.skip('MongoDB indisponible');
  const { J, even, odd, user, post } = await setup();
  const poster = await user(even);
  const accepter = await user(odd);
  const demand = await post(poster, 2);

  // Une dispo écrite sans passer par les routes (le jour proposé ne se modifie plus par elles)
  const disp = await Modification.create({
    userId: poster._id,
    centerId: poster.centerId,
    date: day(2),
    subType: 'disp',
    shiftData: { shift: J._id, team: even._id },
  });
  await refused(demand, accepter, 'DEMAND_OUTDATED');
  await disp.deleteOne();

  await User.updateOne({ _id: poster._id }, { isActive: false });
  await refused(demand, accepter, 'DEMAND_OUTDATED');
  await User.updateOne({ _id: poster._id }, { isActive: true, teams: [] });
  await refused(demand, accepter, 'DEMAND_OUTDATED');
  await stillOpen(demand);
});

test('impossible acceptances are refused, confirmed or not', async (t) => {
  if (!available) return t.skip('MongoDB indisponible');
  const { even, odd, user, post } = await setup();
  const other = await setup();
  const poster = await user(even);
  const demand = await post(poster, 2);

  await refused(demand, await other.user(other.odd), 'DEMAND_OTHER_CENTER');
  await refused(demand, await other.user(other.odd, { isAdmin: true, adminType: 'master' }), 'DEMAND_OTHER_CENTER');
  const past = await post(await user(even), 2);
  await moveDemand(past, -2);
  await refused(past, await user(odd), 'DEMAND_PAST');
  const swapOnly = await post(await user(even), 2);
  await Demand.updateOne({ _id: swapOnly._id }, { type: 'switch' });
  await refused(swapOnly, await user(odd), 'DEMAND_SWAP_ONLY'); // a swap-only demand cannot be taken as a replacement
  await stillOpen(demand);
});

// TEMPORARY(teamless-accept)
test('without a team that day: a replacement is accepted and can be withdrawn, a swap is still refused', async (t) => {
  if (!available) return t.skip('MongoDB indisponible');
  const { J, even, user, post } = await setup();
  const poster = await user(even);
  const noTeamMarker = [{ teamId: null, fromDay: day(-100), toDay: null }];

  for (const [offset, teams] of [
    [2, []],
    [4, noTeamMarker],
  ]) {
    const accepter = await user(even, { teams });
    const demand = await post(poster, offset);
    await assert.rejects(
      swapShifts(String(demand._id), String(accepter._id), { confirmed: true }),
      /pas de vacation à échanger/,
    );

    await acceptDemand(String(demand._id), String(accepter._id));
    const [taken] = await computeUserShifts([day(offset)], accepter._id);
    assert.deepEqual(
      [String(taken.shiftData.shift._id), String(taken.shiftData.team._id), taken.isWorked, taken.substitution.kind],
      [String(J._id), String(even._id), true, 'replacing'],
    );
    assert.equal((await computeUserShifts([day(offset)], poster._id))[0].presence, 'replaced');

    await withdrawFromDemand(String(demand._id), String(accepter._id));
    assert.equal((await computeUserShifts([day(offset)], accepter._id))[0].isWorked, false);
    await stillOpen(demand);
  }
});

test('the past-demand rule says the same in code and as a query: yesterday is past, today is not', async (t) => {
  if (!available) return t.skip('MongoDB indisponible');
  const { even, user, post } = await setup();
  const demand = await post(await user(even), 2);
  const matches = (filter) => Demand.countDocuments({ _id: demand._id, ...filter });
  for (const [offset, isPast] of [
    [-1, true],
    [0, false],
    [1, false],
  ]) {
    await moveDemand(demand, offset);
    assert.equal(isPastDemand(await Demand.findById(demand._id), day(0)), isPast, `code, day ${offset}`);
    assert.deepEqual(
      [await matches(pastDemandFilter(day(0))), await matches(upcomingDemandFilter(day(0)))],
      isPast ? [1, 0] : [0, 1],
      `query, day ${offset}`,
    );
  }
});

test('a past demand can be neither cancelled nor withdrawn, even before the expiry job closes it', async (t) => {
  if (!available) return t.skip('MongoDB indisponible');
  const { even, odd, user, post } = await setup();
  const [poster, accepter] = [await user(even), await user(odd)];
  const past = (promise) => assert.rejects(promise, { status: 400, code: 'DEMAND_PAST' });

  const open = await post(await user(even), 2);
  await moveDemand(open, -1);
  await past(cancelDemand(String(open._id)));
  await stillOpen(open);

  // Acceptée tant qu'elle était à venir, puis son jour passe
  const demand = await post(poster, 2);
  await acceptDemand(String(demand._id), String(accepter._id), { confirmed: true });
  const entries = () => Assignment.countDocuments({ 'substitution.id': demand._id, active: true });
  const written = await entries();
  assert.ok(written > 0);
  await moveDemand(demand, -1);
  await past(cancelDemand(String(demand._id)));
  await past(withdrawFromDemand(String(demand._id), String(accepter._id)));
  const kept = await Demand.findById(demand._id);
  assert.deepEqual(
    [kept.status, String(kept.accepterId), await entries()],
    ['accepted', String(accepter._id), written],
  );

  // Le jour même n'est pas passé
  await moveDemand(demand, 0);
  await withdrawFromDemand(String(demand._id), String(accepter._id));
  await cancelDemand(String(demand._id));
  assert.equal((await Demand.findById(demand._id)).status, 'cancelled');
});

test('a demand cannot be published for a past day; the day itself can', async (t) => {
  if (!available) return t.skip('MongoDB indisponible');
  const { even, odd, user, post } = await setup();
  // L'équipe `odd` travaille la veille, l'équipe `even` le jour même
  const [fromYesterday, fromToday] = [await user(odd), await user(even)];
  await assert.rejects(post(fromYesterday, -1), { status: 400, code: 'DEMAND_PAST' });
  assert.equal(await Demand.countDocuments({ posterId: fromYesterday._id }), 0);
  assert.equal((await post(fromToday, 0)).status, 'open');
});

test('work rules, an entry on the day and a released shift only warn', async (t) => {
  if (!available) return t.skip('MongoDB indisponible');
  const { J, even, odd, user, post } = await setup();
  const accepter = await user(odd);
  const demand = await post(await user(even), 2);
  await Assignment.create({ userId: accepter._id, centerId: accepter.centerId, date: day(2), subType: 'absence' });

  const preview = await acceptDemand(String(demand._id), String(accepter._id));
  assert.equal(preview.needsApproval, true);
  const codes = preview.warnings.map((warning) => warning.code);
  assert.ok(codes.includes('accepterAssignment'), codes.join());
  assert.ok(codes.includes('48hLimit'), codes.join()); // des vacations de 12 h trois jours de suite
  await stillOpen(demand);
  await acceptDemand(String(demand._id), String(accepter._id), { confirmed: true });
  assert.equal((await Demand.findById(demand._id)).status, 'accepted');

  // En dispo sur sa propre vacation, il peut en reprendre une autre : signalé
  const released = await user(odd);
  await registerEntry(released._id, day(3), {
    type: 'modification',
    entryType: 'disp',
    shiftId: J._id,
    teamId: odd._id,
  });
  const second = await post(await user(odd), 3);
  const warned = await acceptDemand(String(second._id), String(released._id));
  assert.ok(warned.warnings.some((warning) => warning.code === 'accepterReleased'));
});

test('the offered day cannot be changed while the demand is waiting', async (t) => {
  if (!available) return t.skip('MongoDB indisponible');
  const { J, even, odd, user, post } = await setup();
  const poster = await user(even);
  const demand = await post(poster, 2);
  const blocked = (promise) => assert.rejects(promise, { status: 422, code: 'DEMAND_OPEN_ON_DAY' });
  const shift = { shiftId: J._id, teamId: even._id };

  await blocked(registerEntry(poster._id, day(2), { type: 'modification', entryType: 'disp', ...shift }));
  await blocked(
    registerEntry(poster._id, day(2), { type: 'hourPatch', startTime: '08:00', endTime: '19:00', ...shift }),
  );
  await blocked(restoreInitialShift(poster._id, day(2)));
  await blocked(deleteAssignment(poster._id, day(2)));
  // Un autre jour reste libre
  await registerEntry(poster._id, day(4), { type: 'modification', entryType: 'disp', ...shift });
  // Une fois la demande acceptée, son auteur est remplacé : la règle habituelle s'applique
  await acceptDemand(String(demand._id), String((await user(odd))._id), { confirmed: true });
});

test('a second shift only warns, and cancelling one demand keeps the other on the calendar', async (t) => {
  if (!available) return t.skip('MongoDB indisponible');
  const { even, odd, user, post } = await setup();
  const accepter = await user(odd);
  const demands = [await post(await user(even), 2), await post(await user(even), 2)];
  const accept = (demand) => acceptDemand(String(demand._id), String(accepter._id), { confirmed: true });
  const heldDemand = async () =>
    String((await computeUserShifts([day(2)], accepter._id))[0].substitution?.demandId ?? null);
  const activeFor = (demand) =>
    Assignment.countDocuments({ userId: accepter._id, active: true, 'substitution.id': demand._id });

  await accept(demands[0]);
  const preview = await acceptDemand(String(demands[1]._id), String(accepter._id));
  assert.ok(preview.warnings.some((warning) => warning.code === 'accepterAlreadyWorking'));
  await accept(demands[1]);

  // La première est annulée par son auteur : la seconde reste acceptée et au calendrier
  await cancelDemand(String(demands[0]._id));
  assert.equal((await Demand.findById(demands[1]._id)).status, 'accepted');
  assert.deepEqual([await activeFor(demands[0]), await activeFor(demands[1])], [0, 1]);
  assert.equal(await heldDemand(), String(demands[1]._id));
});

test('an acceptance that fails leaves no point transfer behind, and the next one creates exactly one', async (t) => {
  if (!available) return t.skip('MongoDB indisponible');
  const { even, odd, user } = await setup();
  const poster = await user(even);
  const [first, second] = [await user(odd), await user(odd)];
  const demand = await createDemand({
    posterId: poster._id,
    posterShift: { date: day(2) },
    points: 5,
    acceptedSwitches: [],
  });
  const transfers = async () =>
    (await PointTransfer.find({ request: demand._id })).map((transfer) => [
      transfer.status,
      String(transfer.receiver),
      transfer.amount,
    ]);
  const accept = (accepter) => acceptDemand(String(demand._id), String(accepter._id), { confirmed: true });

  // La base refuse les entrées de calendrier, écrites après le transfert : toute l'acceptation doit être annulée
  const validate = (validator) =>
    mongoose.connection.db.command({ collMod: Assignment.collection.collectionName, validator });
  const realError = console.error;
  await validate({ refusedOnPurpose: { $exists: true } });
  console.error = () => {};
  try {
    await assert.rejects(accept(first), { status: 500 });
  } finally {
    console.error = realError;
    await validate({});
  }
  await stillOpen(demand);
  assert.deepEqual(await transfers(), [], 'the transfer is rolled back with the acceptance');

  await accept(second);
  assert.deepEqual(await transfers(), [['pending', String(second._id), 5]]);
});

test('earning points above the threshold only warns, for the balance already held', async (t) => {
  if (!available) return t.skip('MongoDB indisponible');
  const { even, odd, user } = await setup();
  const poster = await user(even);
  const demand = await createDemand({
    posterId: poster._id,
    posterShift: { date: day(2) },
    points: 5,
    acceptedSwitches: [],
  });
  const previewFor = async (balance) =>
    acceptDemand(String(demand._id), String((await user(odd, { points: balance }))._id));

  const above = await previewFor(58);
  assert.ok(above.warnings.some((warning) => warning.message === 'Vous avez déjà 58 points, êtes-vous sûr ?'));
  const rich = await user(odd, { points: 200 });
  await acceptDemand(String(demand._id), String(rich._id), { confirmed: true });
  assert.equal((await Demand.findById(demand._id)).status, 'accepted');
});

/** Trois vacations de travail ce jour-là (J, S, N) : une équipe sur chacune */
async function swapWorld() {
  const world = await setup();
  const { center, J } = world;
  const S = await Shift.create({
    name: 'S',
    order: 1,
    type: 'work',
    default: { startTime: '15:00', endTime: '23:00', points: 0 },
  });
  const N = await Shift.create({
    name: 'N',
    order: 2,
    type: 'work',
    default: { startTime: '23:00', endTime: '07:00', endsNextDay: true, points: 0 },
  });
  await Rotation.updateOne({ centerId: center._id }, { days: [J._id, S._id, N._id] });
  const teams = [];
  for (let offset = 0; offset < 3; offset++) {
    teams.push(
      await Team.create({
        name: `S${offset}`,
        center: center._id,
        cycleOffset: offset,
        cycleStartDate: utc(day(-10 + offset)),
      }),
    );
  }
  const dayOf = async (user) => (await computeUserShifts([day(2)], user._id))[0];
  const holding = async (shift) => {
    for (const team of teams) {
      const user = await world.user(team);
      if ((await dayOf(user)).shiftData.shift.name === shift) return user;
    }
    throw new Error(`personne sur ${shift}`);
  };
  const swapDemand = (poster, wanted) =>
    createDemand({
      posterId: poster._id,
      posterShift: { date: day(2) },
      points: 0,
      isTrueSwitch: true,
      acceptedSwitches: [{ shift: wanted._id, points: 0 }],
    });
  const swap = (demand, user) => swapShifts(String(demand._id), String(user._id), { confirmed: true });
  const view = async (user) => {
    const result = await dayOf(user);
    return [
      result.shiftData.shift?.name ?? null,
      result.concurrentShifts
        .map((held) => held.shift.name)
        .sort()
        .join('+'),
    ];
  };
  return { ...world, S, N, holding, swapDemand, swap, view };
}

test('a swap made with a received shift depends on that demand: cancelling the first cancels the second', async (t) => {
  if (!available) return t.skip('MongoDB indisponible');
  const { J, S, holding, swapDemand, swap, view } = await swapWorld();
  const [amy, ben, cleo] = [await holding('J'), await holding('S'), await holding('N')];
  const first = await swapDemand(ben, J);
  await swap(first, amy);
  const second = await swapDemand(cleo, S);
  await swap(second, amy);

  // Deux demandes acceptées, une seule vacation : rien à signaler
  assert.deepEqual(await view(amy), ['N', '']);
  assert.deepEqual((await Demand.findById(second._id)).dependsOn.map(String), [String(first._id)]);

  await cancelDemand(String(first._id));
  assert.notEqual((await Demand.findById(second._id)).status, 'accepted');
  assert.deepEqual(
    [await view(amy), await view(ben), await view(cleo)],
    [
      ['J', ''],
      ['S', ''],
      ['N', ''],
    ],
  );
});

test('withdrawing removes the dependency the acceptance had added', async (t) => {
  if (!available) return t.skip('MongoDB indisponible');
  const { J, S, holding, swapDemand, swap, view } = await swapWorld();
  const [amy, ben, cleo] = [await holding('J'), await holding('S'), await holding('N')];
  const first = await swapDemand(ben, J);
  await swap(first, amy);
  const second = await swapDemand(cleo, S);
  await swap(second, amy);
  await withdrawFromDemand(String(second._id), String(amy._id));

  const reopened = await Demand.findById(second._id);
  assert.deepEqual([reopened.status, reopened.dependsOn.length, reopened.acceptanceDependsOn.length], ['open', 0, 0]);
  // Annuler la première ne touche plus la demande rouverte
  await cancelDemand(String(first._id));
  assert.equal((await Demand.findById(second._id)).status, 'open');
  assert.deepEqual(
    [await view(amy), await view(cleo)],
    [
      ['J', ''],
      ['N', ''],
    ],
  );
});

test('a day holding two shifts is flagged: planning, work check and later acceptances', async (t) => {
  if (!available) return t.skip('MongoDB indisponible');
  const { holding, view } = await swapWorld();
  const accepter = await holding('S');
  const poster = await holding('J');
  const demand = await createDemand({
    posterId: poster._id,
    posterShift: { date: day(2) },
    points: 0,
    acceptedSwitches: [],
  });
  assert.deepEqual(await view(accepter), ['S', '']);
  await acceptDemand(String(demand._id), String(accepter._id), { confirmed: true });

  assert.deepEqual(await view(accepter), ['J', 'J+S']);
  assert.deepEqual(await view(poster), [null, '']);
  const check = await getWorkCheck(String(accepter._id), { from: day(2), to: day(8) });
  assert.equal(check.days.find((d) => d.date === day(2)).hasConcurrentShifts, true);
  assert.equal(check.windows.find((w) => w.start === day(2)).incomplete, true);
  assert.equal(check.windows.find((w) => w.start === day(3))?.incomplete ?? false, false);

  // Le lendemain, une autre acceptation est signalée : les règles ne voient qu'une des deux vacations
  const next = await createDemand({
    posterId: (await holding('S'))._id,
    posterShift: { date: day(3) },
    points: 0,
    acceptedSwitches: [],
  });
  const preview = await acceptDemand(String(next._id), String(accepter._id));
  assert.ok(
    preview.warnings.some((warning) => warning.code === 'concurrentShiftsNearby'),
    preview.warnings.map((w) => w.code).join(),
  );
});
