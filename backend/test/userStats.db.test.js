/**
 * Chiffres d'un centre (`GET /api/stat/center/:centerId`) : ce qui est compté (jours passés, demandes expirées marquées `deleted`,
 * remplacement contre permutation), qui peut figurer au podium, et qui peut lire.
 *
 *   node --test backend/test/userStats.db.test.js
 *
 * Nécessite un MongoDB local (TEST_USER_STATS_MONGO_URI, par défaut mongodb://127.0.0.1:27017/celeste_test_user_stats), supprimé
 * à la fin. Sans MongoDB joignable, les tests sont ignorés.
 */
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import express from 'express';
import mongoose from 'mongoose';
import { Temporal } from '@js-temporal/polyfill';
import Center from '../models/Center.js';
import Demand from '../models/Demand.js';
import Shift from '../models/Shift.js';
import PointTransfer from '../models/PointTransfer.js';
import User from '../models/User.js';
import routes from '../routes/index.js';
import { errorHandler } from '../middleware/errorHandler.js';
import { generateAccessToken } from '../services/auth/auth.refreshToken.js';

// Les tests signent des jetons : le secret vient de l'environnement (ici une valeur d'essai si le fichier .env n'est pas chargé)
process.env.JWT_SECRET ??= 'test-secret';
process.env.JWT_REFRESH_SECRET ??= 'test-refresh-secret';

const URI = process.env.TEST_USER_STATS_MONGO_URI || 'mongodb://127.0.0.1:27017/celeste_test_user_stats';
let available = false;
let server;
let base;

before(async () => {
  if (!/test/i.test(new URL(URI).pathname))
    throw new Error(`TEST_USER_STATS_MONGO_URI doit viser une base de test : ${URI}`);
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

const today = Temporal.Now.plainDateISO('Europe/Paris');
const day = (offset) => today.add({ days: offset }).toString();

const makeCenter = () =>
  Center.create({
    name: 'S',
    OACI: new mongoose.Types.ObjectId().toString().slice(-8),
    type: 'app',
    timeZone: 'Europe/Paris',
  });

const makeUser = (centerId, lastName, extra = {}) =>
  User.create({
    name: 'U',
    lastName,
    email: `${new mongoose.Types.ObjectId()}@x.fr`,
    password: 'x'.repeat(20),
    registrationStatus: 'verified',
    centerId,
    ...extra,
  });

const get = async (path, user) => {
  const headers = {};
  if (user)
    headers.Authorization = `Bearer ${generateAccessToken({ userId: user._id, isAdmin: !!user.isAdmin, adminType: user.adminType, centerId: user.centerId })}`;
  const response = await fetch(base + path, { headers });
  return { status: response.status, body: await response.json().catch(() => null) };
};

test("a user's own figures: what they took, what they asked, their rank and their points", async (t) => {
  if (!available) return t.skip('MongoDB indisponible');
  const center = await makeCenter();
  const me = await makeUser(center._id, 'Me', { points: 30 });
  const other = await makeUser(center._id, 'Other', { points: 0 });
  const J = await Shift.create({
    name: 'J',
    order: 0,
    type: 'work',
    default: { startTime: '07:00', endTime: '19:00', points: 10 },
  });

  const demand = (poster, offset, status, accepter = null, extra = {}) =>
    Demand.create({
      posterId: poster._id,
      centerId: center._id,
      points: 0,
      status,
      accepterId: accepter?._id ?? null,
      posterShift: { shift: J._id, day: day(offset) },
      ...extra,
    });

  // Ce que j'ai pris : deux remplacements et une permutation ; l'autre en a pris un seul
  await demand(other, -3, 'completed', me, { deleted: true });
  await demand(other, -4, 'completed', me, { deleted: true });
  await demand(other, -5, 'completed', me, { deleted: true, accepterShift: { shift: J._id } });
  await demand(me, -6, 'completed', other, { deleted: true });
  // Ce que j'ai demandé : une pourvue (celle ci-dessus), une restée sans preneur, une à venir
  await demand(me, -8, 'expired', null, { deleted: true });
  await demand(me, 5, 'open');
  await demand(me, -9, 'cancelled'); // annulée : ne compte pas
  await demand(other, 4, 'accepted', me); // à venir : pas « réalisé »
  await PointTransfer.create({
    sender: other._id,
    receiver: me._id,
    amount: 20,
    type: 'replacement',
    status: 'completed',
  });
  await PointTransfer.create({ sender: me._id, receiver: other._id, amount: 5, type: 'transfer', status: 'completed' });
  await PointTransfer.create({
    sender: other._id,
    receiver: me._id,
    amount: 99,
    type: 'replacement',
    status: 'pending',
  }); // pas encore versé

  const { status, body } = await get('/stat/me', me);
  assert.equal(status, 200);
  assert.deepEqual(body.done, { replacements: 2, swaps: 1 });
  assert.deepEqual(body.asked, { replacements: 1, swaps: 0, unfilled: 1, upcomingOpen: 1, successRate: 50 });
  assert.deepEqual(body.rank, { position: 1, replacers: 2 });
  assert.deepEqual(body.points, { earned: 20, spent: 5, balance: 30 });
  assert.equal(body.months.length, 6);
  assert.equal(
    body.months.reduce((sum, m) => sum + m.replacements + m.swaps, 0),
    3,
    'what I took, by month',
  );
  assert.equal(
    body.weekdays.reduce((sum, w) => sum + w.count, 0),
    2,
    'only my own demands, past',
  );
  assert.deepEqual(body.topShift, { name: 'J', count: 2 });

  const theirs = await get('/stat/me', other);
  assert.deepEqual(theirs.body.done, { replacements: 1, swaps: 0 }, 'always the caller');
  assert.deepEqual(theirs.body.rank, { position: 2, replacers: 2 });
});

test('a user without a center, or without a token, gets no figures', async (t) => {
  if (!available) return t.skip('MongoDB indisponible');
  const loner = await makeUser(undefined, 'Loner');
  assert.equal((await get('/stat/me', loner)).status, 400);
  assert.equal((await get('/stat/me')).status, 401);
});
