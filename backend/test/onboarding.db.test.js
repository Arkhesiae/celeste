/**
 * Parcours de découverte (`GET /api/onboarding`) : ce qui valide chaque quête, une quête acquise qui le reste, le badge, et la
 * réponse limitée à l'appelant.
 *
 *   node --test backend/test/onboarding.db.test.js
 *
 * Nécessite un MongoDB local (TEST_ONBOARDING_MONGO_URI, par défaut mongodb://127.0.0.1:27017/celeste_test_onboarding), supprimé à
 * la fin. Sans MongoDB joignable, les tests sont ignorés.
 */
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import express from 'express';
import mongoose from 'mongoose';
import Center from '../models/Center.js';
import Demand from '../models/Demand.js';
import Variation from '../models/Variation.js';
import Rotation from '../models/Rotation.js';
import Shift from '../models/Shift.js';
import DayComment from '../models/DayComment.js';
import PointTransfer from '../models/PointTransfer.js';
import Ticket from '../models/Ticket.js';
import { Assignment, CalendarEntry, Modification } from '../models/CalendarEntry.js';
import User from '../models/User.js';
import routes from '../routes/index.js';
import { errorHandler } from '../middleware/errorHandler.js';
import { generateAccessToken } from '../services/auth/auth.refreshToken.js';

// Les tests signent des jetons : le secret vient de l'environnement (ici une valeur d'essai si le fichier .env n'est pas chargé)
process.env.JWT_SECRET ??= 'test-secret';
process.env.JWT_REFRESH_SECRET ??= 'test-refresh-secret';

const URI = process.env.TEST_ONBOARDING_MONGO_URI || 'mongodb://127.0.0.1:27017/celeste_test_onboarding';
let available = false;
let server;
let base;

before(async () => {
  if (!/test/i.test(new URL(URI).pathname)) throw new Error(`TEST_ONBOARDING_MONGO_URI doit viser une base de test : ${URI}`);
  try {
    await mongoose.connect(URI, { serverSelectionTimeoutMS: 2500 });
    await mongoose.connection.dropDatabase();
    available = true;
  } catch {
    available = false;
    return;
  }
  const app = express();
  app.use(express.json());
  app.use('/api', routes);
  app.use(errorHandler);
  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, resolve));
  base = `http://127.0.0.1:${server.address().port}/api`;
});

after(async () => {
  if (server) await new Promise((resolve) => server.close(resolve));
  if (available) await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

const id = () => new mongoose.Types.ObjectId();

const makeUser = (extra = {}) =>
  User.create({
    name: 'U', lastName: 'X', email: `${id()}@x.fr`, password: 'x'.repeat(20), registrationStatus: 'verified',
    centerId: id(), ...extra,
  });

const progressOf = async (user) => {
  const response = await fetch(`${base}/onboarding`, {
    headers: user ? { Authorization: `Bearer ${generateAccessToken({ userId: user._id, centerId: user.centerId })}` } : {},
  });
  return { status: response.status, body: await response.json() };
};

const doneIds = (body) => body.quests.filter((quest) => quest.done).map((quest) => quest.id);

const makeDemand = (posterId, extra = {}) =>
  Demand.create({ posterId, centerId: id(), points: 10, type: 'substitution', posterShift: { day: '2020-01-06' }, ...extra });

const makeTransfer = (sender, receiver, extra = {}) =>
  PointTransfer.create({ sender, receiver, amount: 1, type: 'transfer', status: 'completed', ...extra });

const makeAssignment = (userId, subType = 'training') =>
  Assignment.create({
    userId, centerId: id(), date: '2026-01-05', subType, startTime: '09:00', endTime: '17:00',
    ...(subType === 'substitution' && { substitution: { id: id() } }),
  });
const makeModification = (userId, subType) =>
  Modification.create({
    userId, centerId: id(), date: '2026-01-05', subType, shiftData: { shift: id(), team: id(), selectedVariation: id() },
  });
const makeTicket = (senderId) =>
  Ticket.create({ title: 't', content: 'c', type: 'assistance', senderEmail: 'a@x.fr', senderId });

const questOf = (body, questId) => body.quests.find((quest) => quest.id === questId);

const STARTERS = ['avatar', 'phone', 'team', 'note', 'entry', 'variation', 'assistance'];
// La prise en main déjà acquise : les autres quêtes sont déverrouillées
const makeStarted = (extra = {}) => makeUser({ onboarding: { quests: STARTERS }, ...extra });
const laterDone = (body) => doneIds(body).filter((questId) => !STARTERS.includes(questId));

test('sans jeton : refusé', async (t) => {
  if (!available) return t.skip('MongoDB indisponible');
  assert.equal((await progressOf(null)).status, 401);
});

test('un compte neuf : 0 XP sur 3000, aucune quête, aucun badge', async (t) => {
  if (!available) return t.skip('MongoDB indisponible');
  const { status, body } = await progressOf(await makeUser());
  assert.equal(status, 200);
  assert.deepEqual([body.xp, body.maxXp, body.completedAt, body.unlocked], [0, 3000, null, []]);
  assert.equal(body.quests.length, 22);
  assert.deepEqual(body.quests.filter((quest) => !quest.locked).map((quest) => quest.id), STARTERS);
  assert.deepEqual(questOf(body, 'accept5'), { id: 'accept5', xp: 150, done: false, locked: true, target: 5 });
  assert.deepEqual(doneIds(body), []);
});

test('ce qui est aux autres, ou ne compte pas, ne valide rien', async (t) => {
  if (!available) return t.skip('MongoDB indisponible');
  const user = await makeUser({ teams: [{ teamId: null }] });   // la marque « sans équipe » n'est pas une équipe
  const colleague = await makeUser();

  await makeDemand(colleague._id);
  await makeDemand(colleague._id, { accepterId: user._id, status: 'cancelled' });   // acceptation annulée
  await makeDemand(colleague._id, { accepterId: colleague._id, status: 'completed' });
  await makeTransfer(colleague._id, user._id);                                       // reçu
  await makeTransfer(user._id, colleague._id, { type: 'replacement' });              // le règlement d'une demande
  await makeTransfer(user._id, colleague._id, { status: 'pending' });
  await DayComment.create({ userId: colleague._id, date: '2026-01-05', comment: 'x' });
  await makeAssignment(colleague._id);
  await makeAssignment(user._id, 'substitution');                                    // l'effet d'une demande, pas une saisie
  await makeModification(user._id, 'disp');                                          // pas une variante
  await makeModification(colleague._id, 'variation');
  await makeTicket(colleague._id);
  await makeTicket(null);

  assert.deepEqual(doneIds((await progressOf(user)).body), []);

  const started = await makeStarted();
  await makeDemand(colleague._id, { accepterId: started._id, status: 'cancelled' });
  await makeTransfer(colleague._id, started._id);
  await makeTransfer(started._id, colleague._id, { type: 'replacement' });
  await makeTransfer(started._id, colleague._id, { status: 'pending' });
  assert.deepEqual(laterDone((await progressOf(started)).body), []);
});

test('une demande à soi expirée, sans personne, ne compte pas comme menée au bout', async (t) => {
  if (!available) return t.skip('MongoDB indisponible');
  const user = await makeStarted();
  await makeDemand(user._id, { status: 'completed', accepterId: null });
  assert.deepEqual(laterDone((await progressOf(user)).body), ['demand']);
});

test('une quête acquise le reste, et n’est annoncée qu’une fois', async (t) => {
  if (!available) return t.skip('MongoDB indisponible');
  const user = await makeUser({ avatar: '/avatars/a.png', personalData: { phoneNumber: '0600000000' } });

  const first = (await progressOf(user)).body;
  assert.deepEqual(first.unlocked, ['avatar', 'phone']);
  assert.equal(first.xp, 150);

  await User.updateOne({ _id: user._id }, { avatar: '', 'personalData.phoneNumber': null });
  const second = (await progressOf(user)).body;
  assert.deepEqual(doneIds(second), ['avatar', 'phone']);
  assert.deepEqual([second.xp, second.unlocked], [150, []]);
});

test('affectation, variante et assistance : chacune valide sa quête, même annulée ensuite', async (t) => {
  if (!available) return t.skip('MongoDB indisponible');
  const user = await makeUser();
  await makeAssignment(user._id);
  await makeModification(user._id, 'variation');
  await makeTicket(user._id);
  await CalendarEntry.updateMany({ userId: user._id }, { active: false });
  assert.deepEqual(doneIds((await progressOf(user)).body), ['entry', 'variation', 'assistance']);
});

test('tant que la prise en main n’est pas finie, rien d’autre n’est validé ; ensuite le passé compte d’un coup', async (t) => {
  if (!available) return t.skip('MongoDB indisponible');
  const user = await makeUser({ avatar: '/avatars/c.png', teams: [{ teamId: id() }], points: 25 });
  const colleague = await makeUser();
  await makeDemand(user._id);
  await makeDemand(colleague._id, { accepterId: user._id, status: 'accepted' });
  await makeTransfer(user._id, colleague._id);

  const locked = (await progressOf(user)).body;
  assert.deepEqual([doneIds(locked), locked.xp], [['avatar', 'team'], 150]);
  assert.equal(locked.quests.filter((quest) => quest.locked).length, 15);
  assert.deepEqual([...(await User.findById(user._id).lean()).onboarding.quests], ['avatar', 'team']);

  await User.updateOne({ _id: user._id }, { 'personalData.phoneNumber': '0600000000' });
  await DayComment.create({ userId: user._id, date: '2026-01-05', comment: 'x' });
  await makeAssignment(user._id);
  await makeModification(user._id, 'variation');
  await makeTicket(user._id);

  const open = (await progressOf(user)).body;
  assert.ok(open.quests.every((quest) => !quest.locked));
  assert.deepEqual(laterDone(open), ['demand', 'accept', 'transfer', 'points20']);
  assert.deepEqual(open.unlocked, ['phone', 'note', 'entry', 'variation', 'assistance', 'demand', 'accept', 'transfer', 'points20']);
});

test('variante : acquise quand le tour en vigueur n’en propose aucune (rien à choisir), à faire sinon ou sans tour', async (t) => {
  if (!available) return t.skip('MongoDB indisponible');
  const memberWith = async (variations) => {
    const center = await Center.create({ name: 'C', OACI: id().toString().slice(-8), type: 'app', timeZone: 'Europe/Paris' });
    const work = await Shift.create({
      name: 'J', order: 0, type: 'work', default: { startTime: '07:00', endTime: '19:00', points: 10 }, variations,
    });
    await Rotation.create({
      name: 'R', centerId: center._id, days: [work._id], activationDays: ['2020-01-01'], activationDates: [new Date('2020-01-01')],
    });
    return makeUser({ centerId: center._id });
  };

  assert.deepEqual(doneIds((await progressOf(await memberWith([]))).body), ['variation']);
  assert.deepEqual(doneIds((await progressOf(await memberWith([id()]))).body), []);
  assert.deepEqual(doneIds((await progressOf(await makeUser())).body), []);
});

test('paliers de demandes acceptées : comptés sur les acceptées et les terminées', async (t) => {
  if (!available) return t.skip('MongoDB indisponible');
  const user = await makeStarted();
  const colleague = await makeUser();
  const take = (count, status) =>
    Promise.all(Array.from({ length: count }, () => makeDemand(colleague._id, { accepterId: user._id, status })));

  await take(4, 'accepted');
  await take(3, 'cancelled');
  const four = (await progressOf(user)).body;
  assert.deepEqual(laterDone(four), ['accept']);
  assert.equal(questOf(four, 'accept5').current, 4);

  await take(6, 'completed');
  const ten = (await progressOf(user)).body;
  assert.deepEqual(laterDone(ten), ['accept', 'complete', 'accept5', 'accept10']);
  assert.deepEqual(questOf(ten, 'accept10'), { id: 'accept10', xp: 250, done: true, locked: false, target: 10 });
  assert.equal(questOf(ten, 'accept25').current, 10);
});

test('paliers de points : le solde du moment, vers le haut comme vers le plancher ; pas pour un compte de service', async (t) => {
  if (!available) return t.skip('MongoDB indisponible');
  const user = await makeStarted({ points: 19 });
  assert.deepEqual(laterDone((await progressOf(user)).body), []);

  await User.updateOne({ _id: user._id }, { points: 40 });
  assert.deepEqual(laterDone((await progressOf(user)).body), ['points20', 'points40']);

  await User.updateOne({ _id: user._id }, { points: -39 });
  assert.deepEqual(laterDone((await progressOf(user)).body), ['points20', 'points40']);   // gardés
  await User.updateOne({ _id: user._id }, { points: -40 });
  assert.deepEqual(laterDone((await progressOf(user)).body), ['pointsFloor', 'points20', 'points40']);

  const service = await makeStarted({ points: Number.MAX_SAFE_INTEGER });
  const body = (await progressOf(service)).body;
  assert.deepEqual(laterDone(body), []);
  assert.ok(!('current' in questOf(body, 'points100')));
});

// Une vacation de départ `day`, de `start` à `end` ; `variation` : une variante aux heures données
const makeTakenReplacement = async (user, { day, start, end, endsNextDay = false, variation, accepterShift = null }) => {
  const shift = await Shift.create({
    name: 'S', order: 0, type: 'work', default: { startTime: start, endTime: end, endsNextDay, points: 10 },
  });
  let selectedVariation = null;
  if (variation) {
    selectedVariation = (await Variation.create({ name: 'V', points: 10, ...variation }))._id;
    await Shift.updateOne({ _id: shift._id }, { variations: [selectedVariation] });
  }
  return makeDemand(id(), {
    accepterId: user._id, status: 'accepted', accepterShift,
    posterShift: { shift: shift._id, day, selectedVariation },
  });
};

test('quêtes de saison : un remplacement accepté qui empiète sur la nuit de Noël ou de la Saint-Sylvestre', async (t) => {
  if (!available) return t.skip('MongoDB indisponible');
  const seasonDone = async (user) => (await progressOf(user)).body.quests
    .filter((quest) => ['christmas', 'newYearsEve'].includes(quest.id) && quest.done).map((quest) => quest.id);
  const cases = [
    // [vacation, quête attendue]
    [{ day: '2025-12-24', start: '07:00', end: '19:00' }, 'christmas'],                          // jusqu'après 18 h
    [{ day: '2025-12-24', start: '07:00', end: '18:00' }, null],                                 // finit à 18 h pile
    [{ day: '2025-12-24', start: '22:00', end: '06:00', endsNextDay: true }, 'christmas'],       // la nuit entière
    [{ day: '2025-12-23', start: '22:00', end: '06:00', endsNextDay: true }, null],              // finit le matin du 24
    [{ day: '2025-12-25', start: '05:00', end: '13:00' }, 'christmas'],                          // commence avant 6 h
    [{ day: '2025-12-25', start: '06:00', end: '14:00' }, null],                                 // commence à 6 h pile
    [{ day: '2026-12-31', start: '20:00', end: '04:00', endsNextDay: true }, 'newYearsEve'],
    [{ day: '2027-01-01', start: '00:00', end: '08:00' }, 'newYearsEve'],                        // la fin de la nuit, l'année suivante
    [{ day: '2025-12-30', start: '07:00', end: '19:00' }, null],
    [{ day: '2025-12-24', start: '12:00', end: '15:00', variation: { startTime: '17:00', endTime: '23:00' } }, 'christmas'],   // la variante choisie
  ];
  for (const [shift, expected] of cases) {
    const user = await makeStarted();
    await makeTakenReplacement(user, shift);
    assert.deepEqual(await seasonDone(user), expected ? [expected] : [], JSON.stringify(shift));
  }

  // Une permutation (l'accepteur donne une vacation à lui), une demande non acceptée ou d'un autre : rien
  const swapper = await makeStarted();
  await makeTakenReplacement(swapper, { day: '2025-12-24', start: '07:00', end: '19:00', accepterShift: { shift: id(), day: '2025-12-25' } });
  await makeTakenReplacement(await makeStarted(), { day: '2025-12-24', start: '07:00', end: '19:00' });
  assert.deepEqual(await seasonDone(swapper), []);

  // Avant la prise en main, rien n'est validé ; après, le passé compte. Une fois acquise, la quête reste, et ne rapporte pas d'XP
  const late = await makeUser();
  await makeTakenReplacement(late, { day: '2025-12-24', start: '07:00', end: '19:00' });
  assert.equal(questOf((await progressOf(late)).body, 'christmas').locked, true);
  await User.updateOne({ _id: late._id }, { 'onboarding.quests': STARTERS });
  const body = (await progressOf(late)).body;
  assert.deepEqual([questOf(body, 'christmas').done, questOf(body, 'christmas').xp, questOf(body, 'newYearsEve').done], [true, 0, false]);
  assert.equal(body.xp, 450 + 200, 'la prise en main (450) et « accepter » (200) : la saison n’ajoute rien');
});

test('quêtes de saison : le badge ne les exige pas, et elles restent à valider après lui', async (t) => {
  if (!available) return t.skip('MongoDB indisponible');
  const required = ['avatar', 'phone', 'team', 'note', 'entry', 'variation', 'assistance', 'demand', 'accept', 'transfer', 'complete',
    'accept5', 'accept10', 'accept25', 'accept50', 'pointsFloor', 'points20', 'points40', 'points80', 'points100'];
  const user = await makeUser({ onboarding: { quests: required, completedAt: new Date() } });
  const before = (await progressOf(user)).body;
  assert.deepEqual([before.xp, before.maxXp], [3000, 3000]);
  assert.deepEqual(doneIds(before).filter((questId) => ['christmas', 'newYearsEve'].includes(questId)), []);

  await makeTakenReplacement(user, { day: '2026-12-31', start: '19:00', end: '07:00', endsNextDay: true });
  const after = (await progressOf(user)).body;
  assert.deepEqual([questOf(after, 'newYearsEve').done, questOf(after, 'christmas').done, after.unlocked], [true, false, ['newYearsEve']]);
  assert.equal(after.xp, 3000);
});

test('toutes les quêtes : le badge est daté une fois et reste ; les collègues le voient sur le compte', async (t) => {
  if (!available) return t.skip('MongoDB indisponible');
  const user = await makeUser({
    avatar: '/avatars/b.png', personalData: { phoneNumber: '0600000000' }, teams: [{ teamId: id() }], points: -40,
  });
  const colleague = await makeUser();

  await DayComment.create({ userId: user._id, date: '2026-01-05', comment: 'x' });
  await makeAssignment(user._id);
  await makeModification(user._id, 'variation');
  await makeTicket(user._id);
  const own = await makeDemand(user._id, { status: 'cancelled' });                    // publiée, même annulée ensuite
  const taken = await Promise.all(
    Array.from({ length: 50 }, () => makeDemand(colleague._id, { accepterId: user._id, status: 'accepted' })),
  );
  await makeTransfer(user._id, colleague._id);
  await progressOf(user);                                                            // le plancher
  await User.updateOne({ _id: user._id }, { points: 100 });
  const before = await User.findById(user._id).lean();

  const almost = (await progressOf(user)).body;
  assert.deepEqual([almost.xp, almost.completedAt], [2750, null]);
  assert.deepEqual(almost.quests.filter((quest) => !quest.done).map((quest) => quest.id), ['complete', 'christmas', 'newYearsEve']);

  await Demand.updateOne({ _id: taken[0]._id }, { status: 'completed', deleted: true });   // ce que fait la tâche d'expiration
  const full = (await progressOf(user)).body;
  assert.deepEqual([full.xp, full.unlocked], [3000, ['complete']]);
  assert.ok(full.completedAt);

  await Promise.all([
    Demand.deleteMany({ _id: { $in: [own._id, ...taken.map((demand) => demand._id)] } }),
    DayComment.deleteMany({ userId: user._id }),
  ]);
  const later = (await progressOf(user)).body;
  assert.deepEqual([later.xp, later.completedAt, later.unlocked], [3000, full.completedAt, []]);

  const stored = await User.findById(user._id);
  assert.equal(stored.toJSON().onboarding.completedAt.toISOString(), full.completedAt);
  assert.equal(stored.updatedAt.getTime(), before.updatedAt.getTime(), 'la lecture ne passe pas pour une modification du compte');
});

test('statistiques : réservées aux administrateurs, limitées à leur centre, tous les centres pour le principal', async (t) => {
  if (!available) return t.skip('MongoDB injoignable');
  const centerId = id();
  const member = await makeUser({ centerId, onboarding: { quests: ['avatar', 'phone'] } });
  await makeUser({ centerId, onboarding: { quests: ['christmas'], completedAt: new Date() } });
  await makeUser({ centerId, isActive: false, onboarding: { quests: ['avatar'] } });
  await makeUser({ centerId: id(), onboarding: { quests: ['avatar'] } });
  const local = await makeUser({ centerId, isAdmin: true, adminType: 'local' });
  const master = await makeUser({ centerId, isAdmin: true, adminType: 'master', points: Number.MAX_SAFE_INTEGER });

  const read = async (user) => {
    const response = await fetch(`${base}/onboarding/statistics`, {
      headers: user ? { Authorization: `Bearer ${generateAccessToken({ userId: user._id, isAdmin: user.isAdmin, adminType: user.adminType, centerId: user.centerId })}` } : {},
    });
    return { status: response.status, body: await response.json() };
  };
  assert.equal((await read()).status, 401);
  assert.equal((await read(member)).status, 403);

  const { status, body } = await read(local);
  assert.equal(status, 200);
  const count = (list, questId) => list.quests.find((quest) => quest.id === questId).count;
  assert.equal(body.users, 3);
  assert.equal(body.badges, 1);
  assert.equal(count(body, 'avatar'), 2);
  assert.equal(count(body, 'accept50'), 1);
  assert.equal(count(body, 'christmas'), 1);
  assert.equal(count(body, 'newYearsEve'), 0);
  assert.deepEqual(body.xp, [{ xp: 0, count: 1 }, { xp: 150, count: 1 }, { xp: 3000, count: 1 }]);

  const all = (await read(master)).body;
  assert.ok(all.users > body.users);
  assert.ok(count(all, 'avatar') > count(body, 'avatar'));
});
