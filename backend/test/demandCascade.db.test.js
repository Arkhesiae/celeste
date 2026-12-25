/**
 * Les demandes annulées parce qu'elles dépendaient d'une autre prennent le même statut final qu'elle : `system-cancelled` quand le
 * système agit (changement de planning), `cancelled` quand un utilisateur annule ou se désiste.
 *
 *   node --test backend/test/demandCascade.db.test.js
 *
 * Nécessite un MongoDB local en replica set (TEST_CASCADE_MONGO_URI, par défaut mongodb://127.0.0.1:27017/celeste_test_cascade),
 * supprimé à la fin. Sans MongoDB joignable, les tests sont ignorés.
 */
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { Temporal } from '@js-temporal/polyfill';
import Demand from '../models/Demand.js';
// Le désistement peuple la vacation et l'équipe de la demande : leurs modèles doivent être déclarés
import '../models/Shift.js';
import '../models/Variation.js';
import '../models/Team.js';
import { inTransaction } from '../utils/mongo.js';
import { cancelDemandWithSession, withdrawFromDemandWithSession } from '../services/demand/demand.cascade.js';
import { sanitizeUserPeriod } from '../services/user/user.sanitizePeriod.js';

const URI = process.env.TEST_CASCADE_MONGO_URI || 'mongodb://127.0.0.1:27017/celeste_test_cascade';
let available = false;

before(async () => {
  if (!/test/i.test(new URL(URI).pathname))
    throw new Error(`TEST_CASCADE_MONGO_URI doit viser une base de test : ${URI}`);
  try {
    await mongoose.connect(URI, { serverSelectionTimeoutMS: 2500 });
    await mongoose.connection.dropDatabase();
    await Demand.createCollection();
    available = true;
  } catch {
    available = false;
  }
});

after(async () => {
  if (available) await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

const today = Temporal.Now.plainDateISO('Europe/Paris');
const day = today.add({ days: 5 }).toString();
const id = () => new mongoose.Types.ObjectId();

/**
 * Une demande acceptée, une qui en dépend (acceptée), une qui dépend de celle-là (ouverte), et une déjà terminée qui dépend de la
 * première.
 */
async function chain() {
  const insert = async (extra) =>
    (
      await Demand.collection.insertOne({
        posterId: id(),
        centerId: id(),
        type: 'substitution',
        status: 'open',
        deleted: false,
        dependsOn: [],
        acceptanceDependsOn: [],
        points: 0,
        posterShift: { shift: id(), teamId: id(), day },
        ...extra,
      })
    ).insertedId;
  const root = await insert({ status: 'accepted', accepterId: id() });
  const child = await insert({ status: 'accepted', accepterId: id(), dependsOn: [root] });
  const grandChild = await insert({ dependsOn: [child] });
  const finished = await insert({ status: 'completed', dependsOn: [root] });
  const statuses = async () =>
    Promise.all(
      [root, child, grandChild, finished].map(async (demand) => (await Demand.findById(demand).lean()).status),
    );
  const stored = async () => Demand.findById(root).lean();
  return { root, statuses, stored };
}

for (const [reason, expected] of [
  ['system-cancelled', 'system-cancelled'],
  [undefined, 'cancelled'],
]) {
  test(`annulation (${expected}) : toute la chaîne prend ce statut, une demande terminée ne change pas`, async (t) => {
    if (!available) return t.skip('MongoDB indisponible');
    const s = await chain();
    await inTransaction((session) => cancelDemandWithSession(s.root, { session, reason }));
    assert.deepEqual(await s.statuses(), [expected, expected, expected, 'completed']);
  });

  test(`désistement : la demande rouvre, ce qui en dépendait est ${expected}`, async (t) => {
    if (!available) return t.skip('MongoDB indisponible');
    const s = await chain();
    const { accepterId } = await s.stored();
    await inTransaction((session) => withdrawFromDemandWithSession(s.root, accepterId, { session, reason }));
    assert.deepEqual(await s.statuses(), ['open', expected, expected, 'completed']);
  });
}

test('changement de planning (sanitizeUserPeriod) : system-cancelled, pour l’auteur comme pour l’accepteur', async (t) => {
  if (!available) return t.skip('MongoDB indisponible');
  const asPoster = await chain();
  await sanitizeUserPeriod((await asPoster.stored()).posterId, { from: today.toString() });
  assert.deepEqual(await asPoster.statuses(), [
    'system-cancelled',
    'system-cancelled',
    'system-cancelled',
    'completed',
  ]);

  const asAccepter = await chain();
  await sanitizeUserPeriod((await asAccepter.stored()).accepterId, { from: today.toString() });
  assert.deepEqual(await asAccepter.statuses(), ['open', 'system-cancelled', 'system-cancelled', 'completed']);
});
