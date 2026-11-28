/**
 * Contrôles partagés : compte actif (anciens comptes compris), équipe et centre vivants, et la règle commune à tout départ d'un
 * centre (rattachement par l'administrateur principal, centre supprimé).
 *
 *   node --test backend/test/sharedGuards.db.test.js
 *
 * Nécessite un MongoDB local en replica set (TEST_SHARED_GUARDS_MONGO_URI, par défaut
 * mongodb://127.0.0.1:27017/celeste_test_shared_guards), supprimé à la fin. Sans MongoDB joignable, les tests sont ignorés.
 */
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import Center from '../models/Center.js';
import Team from '../models/Team.js';
import User from '../models/User.js';
import Demand from '../models/Demand.js';
import PointTransfer from '../models/PointTransfer.js';
import { activeAccount, isActiveAccount } from '../utils/accounts.js';
import { assertNoDeletedTeam, findLiveTeam } from '../services/team/team.find.js';
import { findLiveCenter } from '../services/center/center.find.js';
import { deleteCenter } from '../services/center/center.delete.js';
import { assignUserToCenter } from '../services/user/user.account.js';
import { requestCenterTransfer } from '../services/centerTransfer/centerTransfer.request.js';
import { acceptCenterTransfer } from '../services/centerTransfer/centerTransfer.accept.js';
import { getTeamAtDay } from '../services/team/team.atDay.js';
import { todayIn } from '../utils/dates/plainDate.js';

const URI = process.env.TEST_SHARED_GUARDS_MONGO_URI || 'mongodb://127.0.0.1:27017/celeste_test_shared_guards';
let available = false;
const today = todayIn('Europe/Paris');
const day = (offset) => today.add({ days: offset }).toString();
const utc = (key) => new Date(`${key}T00:00:00Z`);
const realLog = console.log;

before(async () => {
  if (!/test/i.test(new URL(URI).pathname)) throw new Error(`TEST_SHARED_GUARDS_MONGO_URI doit viser une base de test : ${URI}`);
  try {
    await mongoose.connect(URI, { serverSelectionTimeoutMS: 2500 });
    await mongoose.connection.dropDatabase();
    await Promise.all(Object.values(mongoose.connection.models).map((model) => model.createCollection().catch(() => {})));
    available = true;
  } catch {
    available = false;
  }
  console.log = () => {};   // les mails simulés
});

after(async () => {
  console.log = realLog;
  if (available) await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

let counter = 0;
const makeCenter = (extra = {}) => Center.create({ name: `G${(counter += 1)}`, OACI: new mongoose.Types.ObjectId().toString().slice(-8), type: 'app', timeZone: 'Europe/Paris', ...extra });
const makeUser = (centerId, extra = {}) => {
  counter += 1;
  return User.create({ name: `u${counter}`, lastName: 'T', email: `g${counter}@x.fr`, password: 'x'.repeat(20), registrationStatus: 'verified', centerId, points: 50, ...extra });
};
const permanent = (teamId, from) => ({ teamId, fromDay: day(from), fromDate: utc(day(from)), toDay: null, toDate: null });
const openDemand = (posterId, centerId, offset) => Demand.collection.insertOne({
  posterId, centerId, type: 'substitution', status: 'open', deleted: false, dependsOn: [], points: 1,
  posterShift: { day: day(offset), date: utc(day(offset)) },
}).then((result) => result.insertedId);

test('an account without the isActive field is active, for the check and for queries', async (t) => {
  if (!available) return t.skip('MongoDB indisponible');
  assert.deepEqual([{ isActive: true }, {}, { isActive: false }, null].map(isActiveAccount), [true, true, false, false]);

  const center = await makeCenter();
  const legacy = await makeUser(center._id);
  await User.collection.updateOne({ _id: legacy._id }, { $unset: { isActive: '' } });
  await makeUser(center._id, { isActive: false });
  const found = await User.find({ centerId: center._id, ...activeAccount() });
  assert.deepEqual(found.map((user) => String(user._id)), [String(legacy._id)]);
});

test('a deleted team or center is not found by any action', async (t) => {
  if (!available) return t.skip('MongoDB indisponible');
  const live = await makeCenter();
  const dead = await makeCenter({ deleted: true });
  const team = await Team.create({ name: '1', center: live._id });
  const gone = await Team.create({ name: '2', center: live._id, deleted: true });

  assert.equal(String((await findLiveTeam(team._id))._id), String(team._id));
  assert.equal(String((await findLiveCenter(live._id))._id), String(live._id));
  await assert.rejects(findLiveTeam(gone._id), { status: 404 });
  await assert.rejects(findLiveTeam(new mongoose.Types.ObjectId()), { status: 404 });
  await assert.rejects(findLiveCenter(dead._id), { status: 404 });
  await assertNoDeletedTeam([team._id]);
  await assert.rejects(assertNoDeletedTeam([team._id, gone._id]), { status: 404 });

  const user = await makeUser(live._id);
  await assert.rejects(assignUserToCenter(String(user._id), String(dead._id), { confirmed: true }), { status: 404 });
  await assert.rejects(requestCenterTransfer(String(user._id), { toCenterId: String(dead._id), reason: 'r' }), { status: 404 });
  assert.equal(String((await User.findById(user._id)).centerId), String(live._id));

  // Une demande déposée avant la suppression du centre d'arrivée ne s'accepte pas
  await User.collection.updateOne({ _id: user._id }, { $set: { pendingCenterTransfer: { toCenterId: dead._id, reason: 'r', requestedAt: new Date() } } });
  await assert.rejects(acceptCenterTransfer(String(user._id), { userId: String(user._id), adminType: 'master' }), { status: 404 });
});

test('assigning a center leaves the old one entirely, after confirmation', async (t) => {
  if (!available) return t.skip('MongoDB indisponible');
  const from = await makeCenter();
  const to = await makeCenter();
  const team = await Team.create({ name: '1', center: from._id });
  const colleague = await makeUser(from._id);
  const user = await makeUser(from._id, {
    isAdmin: true, adminType: 'local', teams: [permanent(team._id, -30)],
    pendingCenterTransfer: { toCenterId: to._id, reason: 'r' },
  });
  const upcoming = await openDemand(user._id, from._id, 4);
  const past = await openDemand(user._id, from._id, -4);
  // Le type est choisi par le client : c'est l'absence de demande qui fait le transfert manuel
  const manual = await PointTransfer.create({ sender: colleague._id, receiver: user._id, amount: 2, type: 'swap', status: 'pending', effectiveDate: utc(day(9)) });
  const earned = await PointTransfer.create({ sender: colleague._id, receiver: user._id, amount: 3, type: 'replacement', status: 'pending', effectiveDate: utc(day(9)), request: past });

  const preview = await assignUserToCenter(String(user._id), String(to._id));
  assert.equal(preview.needsApproval, true);
  assert.deepEqual([preview.losesAdminRole, preview.isLastCenterAdmin], [true, true]);
  assert.deepEqual(preview.demands.map((demand) => demand.id), [String(upcoming)]);
  assert.deepEqual(preview.pendingTransfers.map((transfer) => transfer.id), [String(manual._id)]);
  assert.equal(String((await User.findById(user._id)).centerId), String(from._id), 'the preview writes nothing');

  await assignUserToCenter(String(user._id), String(to._id), { confirmed: true });
  const moved = await User.findById(user._id);
  assert.equal(String(moved.centerId), String(to._id));
  assert.deepEqual([moved.isAdmin, moved.adminType, moved.pendingCenterTransfer, moved.points], [false, null, null, 50]);
  assert.equal(getTeamAtDay(moved.teams, day(1)), null);
  assert.equal(String(getTeamAtDay(moved.teams, day(-1)).teamId), String(team._id));
  assert.notEqual((await Demand.findById(upcoming).lean()).status, 'open');
  assert.equal((await Demand.findById(past).lean()).status, 'open');
  assert.equal((await PointTransfer.findById(manual._id)).status, 'cancelled');
  assert.equal((await PointTransfer.findById(earned._id)).status, 'pending');
});

test('the master admin keeps the role, and nothing to cancel needs no confirmation', async (t) => {
  if (!available) return t.skip('MongoDB indisponible');
  const from = await makeCenter();
  const to = await makeCenter();
  const master = await makeUser(from._id, { isAdmin: true, adminType: 'master' });
  const result = await assignUserToCenter(String(master._id), String(to._id));
  assert.equal(result.needsApproval, undefined);
  const moved = await User.findById(master._id);
  assert.deepEqual([moved.isAdmin, moved.adminType, String(moved.centerId)], [true, 'master', String(to._id)]);
});

test('deleting a center strips local admins and frees those who asked to join it', async (t) => {
  if (!available) return t.skip('MongoDB indisponible');
  const doomed = await makeCenter();
  const other = await makeCenter();
  const admin = await makeUser(doomed._id, { isAdmin: true, adminType: 'local' });
  const applicant = await makeUser(other._id, { pendingCenterTransfer: { toCenterId: doomed._id, reason: 'r' } });

  await deleteCenter(String(doomed._id));
  const detached = await User.findById(admin._id);
  assert.deepEqual([detached.isAdmin, detached.adminType, detached.centerId ?? null], [false, null, null]);
  assert.equal((await User.findById(applicant._id)).pendingCenterTransfer, null);
});
