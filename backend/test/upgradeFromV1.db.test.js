/**
 * Mise à niveau d'une base écrite par la version publiée précédente (scripts/lib/upgradeFromV1.js) : données insérées telles que
 * l'ancienne version les écrivait (aucun jumeau « jour », aucune entrée de calendrier), puis planning de la nouvelle version.
 *
 *   node --test backend/test/upgradeFromV1.db.test.js
 *
 * Nécessite un MongoDB local en replica set (TEST_UPGRADE_MONGO_URI, par défaut mongodb://127.0.0.1:27017/celeste_test_upgrade),
 * supprimé à la fin. Sans MongoDB joignable, les tests sont ignorés.
 */
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import Demand from '../models/Demand.js';
import { CalendarEntry } from '../models/CalendarEntry.js';
import { computeUserShifts } from '../services/planning/index.js';
import { analyseUpgrade, applyUpgrade } from '../scripts/lib/upgradeFromV1.js';

const URI = process.env.TEST_UPGRADE_MONGO_URI || 'mongodb://127.0.0.1:27017/celeste_test_upgrade';
let available = false;

before(async () => {
  if (!/test/i.test(new URL(URI).pathname)) throw new Error(`TEST_UPGRADE_MONGO_URI doit viser une base de test : ${URI}`);
  try {
    await mongoose.connect(URI, { serverSelectionTimeoutMS: 2500 });
    await mongoose.connection.dropDatabase();
    available = true;
  } catch {
    available = false;
  }
});

after(async () => {
  if (available) await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

const id = () => new mongoose.Types.ObjectId();
const date = (day) => new Date(`${day}T00:00:00Z`);
const DAY = '2027-03-10';

/** Un centre, une rotation d'un seul jour travaillé, trois équipes (matin pour toutes), trois agents ; une rotation supprimée plus récente */
async function seed () {
  const db = mongoose.connection.db;
  await db.dropDatabase();
  const ids = { center: id(), shift: id(), deletedShift: id(), teams: [id(), id(), id()], users: [id(), id(), id()], deletedRotation: id() };
  const shift = (_id, name) => ({ _id, name, order: 0, type: 'work', optional: false, deleted: false, variations: [], default: { startTime: '06:00', endTime: '14:00', points: 10, endsNextDay: false } });
  await db.collection('shifts').insertMany([shift(ids.shift, 'Matin'), shift(ids.deletedShift, 'Supprimée')]);
  await db.collection('centers').insertOne({ _id: ids.center, name: 'Test', OACI: 'ZZZZ', type: 'crna', timeZone: 'Europe/Paris', deleted: false });
  await db.collection('rotations').insertMany([
    { name: 'En service', centerId: ids.center, days: [ids.shift], activationDates: [date('2026-01-01')], deleted: false },
    { _id: ids.deletedRotation, name: 'Supprimée', centerId: ids.center, days: [ids.deletedShift], activationDates: [date('2026-06-01')], deleted: true },
  ]);
  await db.collection('teams').insertMany(ids.teams.map((_id, order) => ({ _id, name: String(order + 1), center: ids.center, cycleStartDate: date('2026-01-01'), deleted: false, order })));
  await db.collection('users').insertMany(ids.users.map((_id, i) => ({
    _id, name: `U${i}`, lastName: 'Test', email: `u${i}@x.fr`, password: 'x', centerId: ids.center, points: 0, registrationStatus: 'verified', refreshTokens: [],
    teams: [{ _id: id(), teamId: ids.teams[i], fromDate: date('2026-01-01'), toDate: null }],
  })));
  return ids;
}

const oldDemand = (ids, { poster, accepter, team = poster, swap, createdAt, day = DAY, status = 'accepted', deleted = false }) => ({
  _id: id(), posterId: ids.users[poster], accepterId: ids.users[accepter], centerId: ids.center, status, deleted, points: 10,
  type: swap ? 'switch' : 'substitution', comment: '', acceptedSwitches: [], createdAt,
  posterShift: { _id: id(), shift: ids.shift, date: date(day), teamId: ids.teams[team] },
  ...(swap && { accepterShift: { _id: id(), shift: ids.shift, date: date(day), teamId: ids.teams[accepter] } }),
});

const shiftOf = async (ids, index, day = DAY) => (await computeUserShifts([day], ids.users[index]))[0];

test("sans --apply, rien n'est écrit et le rapport dit ce qui sera fait", async (t) => {
  if (!available) return t.skip('MongoDB indisponible');
  const ids = await seed();
  await mongoose.connection.db.collection('substitutions').insertMany([
    oldDemand(ids, { poster: 0, accepter: 1, createdAt: date('2026-02-01') }),
    oldDemand(ids, { poster: 1, accepter: 2, createdAt: date('2026-02-02'), status: 'open' }),
    oldDemand(ids, { poster: 1, accepter: 2, createdAt: date('2026-02-03'), status: 'completed', deleted: true }),
  ]);

  const report = await analyseUpgrade();

  assert.equal(report.demands.length, 1);
  assert.equal(report.deletedRotations.length, 1);
  assert.equal(report.refusal, null);
  assert.equal(await CalendarEntry.estimatedDocumentCount(), 0);
});

test('remplacement accepté et rotation supprimée : le planning de la nouvelle version retrouve celui de l’ancienne', async (t) => {
  if (!available) return t.skip('MongoDB indisponible');
  const ids = await seed();
  const demand = oldDemand(ids, { poster: 0, accepter: 1, createdAt: date('2026-02-01') });
  await mongoose.connection.db.collection('substitutions').insertOne(demand);

  const result = await applyUpgrade();

  assert.deepEqual({ ...result, anomalies: result.anomalies.length }, { rotations: 1, demands: 1, anomalies: 0, invisible: [] });
  const replaced = await shiftOf(ids, 0);
  assert.equal(replaced.presence, 'replaced');
  const replacer = await shiftOf(ids, 1);
  assert.equal(replacer.substitution.kind, 'replacing');
  assert.equal(String(replacer.shiftData.team._id), String(ids.teams[0]));
  // La rotation supprimée ne gouverne plus aucun jour
  assert.equal((await shiftOf(ids, 2)).baseShift.name, 'Matin');
});

test('permutation et chaîne : les deux planning sont repris et la seconde demande dépend de la première', async (t) => {
  if (!available) return t.skip('MongoDB indisponible');
  const ids = await seed();
  const first = oldDemand(ids, { poster: 0, accepter: 1, createdAt: date('2026-02-01') });
  // L'agent 1, qui a repris la vacation de l'agent 0, la cède à l'agent 2
  const second = oldDemand(ids, { poster: 1, accepter: 2, team: 0, createdAt: date('2026-02-02') });
  const swap = oldDemand(ids, { poster: 0, accepter: 2, swap: true, createdAt: date('2026-02-03'), day: '2027-03-11' });
  await mongoose.connection.db.collection('substitutions').insertMany([swap, second, first]);

  const result = await applyUpgrade();

  assert.deepEqual(result.invisible, []);
  assert.equal(result.demands, 3);
  assert.deepEqual((await Demand.findById(second._id)).dependsOn.map(String), [String(first._id)]);
  assert.equal((await shiftOf(ids, 1)).presence, 'replaced');
  assert.equal((await shiftOf(ids, 2)).substitution.kind, 'replacing');
  assert.equal((await shiftOf(ids, 0, '2027-03-11')).substitution.kind, 'exchanged');
  assert.equal((await shiftOf(ids, 2, '2027-03-11')).substitution.kind, 'exchanged');
});

test('une base déjà mise à niveau est refusée ; --force ne crée que ce qui manque et laisse les rotations', async (t) => {
  if (!available) return t.skip('MongoDB indisponible');
  const ids = await seed();
  const db = mongoose.connection.db;
  await db.collection('substitutions').insertOne(oldDemand(ids, { poster: 0, accepter: 1, createdAt: date('2026-02-01') }));
  await applyUpgrade();
  const entries = await CalendarEntry.estimatedDocumentCount();

  await db.collection('rotations').updateOne({ _id: ids.deletedRotation }, { $set: { activationDates: [date('2026-06-01')] } });
  await assert.rejects(applyUpgrade(), /refusée/);
  const forced = await applyUpgrade({ force: true });

  assert.deepEqual({ rotations: forced.rotations, demands: forced.demands }, { rotations: 0, demands: 0 });
  assert.equal(await CalendarEntry.estimatedDocumentCount(), entries);
  assert.equal((await db.collection('rotations').findOne({ _id: ids.deletedRotation })).activationDates.length, 1);
});

test('une demande acceptée incomplète est signalée, les autres sont reprises', async (t) => {
  if (!available) return t.skip('MongoDB indisponible');
  const ids = await seed();
  const broken = oldDemand(ids, { poster: 2, accepter: 1, createdAt: date('2026-02-01') });
  delete broken.posterShift.teamId;
  await mongoose.connection.db.collection('substitutions').insertMany([broken, oldDemand(ids, { poster: 0, accepter: 1, createdAt: date('2026-02-02') })]);

  const result = await applyUpgrade();

  assert.equal(result.demands, 1);
  assert.deepEqual(result.anomalies.map((a) => a.id), [String(broken._id)]);
});
