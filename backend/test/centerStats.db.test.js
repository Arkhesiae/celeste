/**
 * Chiffres d'un centre (`GET /api/stat/center/:centerId`) : ce qui est compté (jours passés, demandes expirées marquées `deleted`,
 * remplacement contre permutation), qui peut figurer au podium, et qui peut lire.
 *
 *   node --test backend/test/centerStats.db.test.js
 *
 * Nécessite un MongoDB local (TEST_CENTER_STATS_MONGO_URI, par défaut mongodb://127.0.0.1:27017/celeste_test_center_stats), supprimé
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
import User from '../models/User.js';
import routes from '../routes/index.js';
import { errorHandler } from '../middleware/errorHandler.js';
import { generateAccessToken } from '../services/auth/auth.refreshToken.js';

// Les tests signent des jetons : le secret vient de l'environnement (ici une valeur d'essai si le fichier .env n'est pas chargé)
process.env.JWT_SECRET ??= 'test-secret';
process.env.JWT_REFRESH_SECRET ??= 'test-refresh-secret';

const URI = process.env.TEST_CENTER_STATS_MONGO_URI || 'mongodb://127.0.0.1:27017/celeste_test_center_stats';
let available = false;
let server;
let base;

before(async () => {
  if (!/test/i.test(new URL(URI).pathname)) throw new Error(`TEST_CENTER_STATS_MONGO_URI doit viser une base de test : ${URI}`);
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
  Center.create({ name: 'S', OACI: new mongoose.Types.ObjectId().toString().slice(-8), type: 'app', timeZone: 'Europe/Paris' });

const makeUser = (centerId, lastName, extra = {}) =>
  User.create({
    name: 'U', lastName, email: `${new mongoose.Types.ObjectId()}@x.fr`, password: 'x'.repeat(20),
    registrationStatus: 'verified', centerId, ...extra,
  });

const get = async (path, user) => {
  const headers = {};
  if (user) headers.Authorization = `Bearer ${generateAccessToken({ userId: user._id, isAdmin: !!user.isAdmin, adminType: user.adminType, centerId: user.centerId })}`;
  const response = await fetch(base + path, { headers });
  return { status: response.status, body: await response.json().catch(() => null) };
};

test('only past demands of the last twelve months are counted, and only active members are named', async (t) => {
  if (!available) return t.skip('MongoDB indisponible');
  const center = await makeCenter();
  const poster = await makeUser(center._id, 'Poster', { points: 10 });
  const best = await makeUser(center._id, 'Best', { points: -5 });
  const second = await makeUser(center._id, 'Second', { points: 20 });
  const gone = await makeUser(center._id, 'Gone', { points: 500, isActive: false });
  await makeUser(center._id, 'Service', { points: Number.MAX_SAFE_INTEGER, isAdmin: true, adminType: 'local' });   // compte de démarrage : ni membre ni points
  const J = await Shift.create({ name: 'J', order: 0, type: 'work', default: { startTime: '07:00', endTime: '19:00', points: 10 } });
  const sameName = await Shift.create({ name: 'J', order: 0, type: 'work', default: { startTime: '08:00', endTime: '18:00', points: 10 } });

  const demand = (offset, status, accepter = null, extra = {}) =>
    Demand.create({
      posterId: poster._id, centerId: center._id, points: 0, status, accepterId: accepter?._id ?? null,
      posterShift: { shift: J._id, day: day(offset), date: new Date(`${day(offset)}T00:00:00Z`) }, ...extra,
    });

  // La tâche d'expiration pose `deleted` sur les demandes terminées ou expirées : elles comptent
  await demand(-3, 'completed', best, { deleted: true });
  await demand(-4, 'completed', best, { deleted: true, posterShift: { shift: sameName._id, day: day(-4), date: new Date(`${day(-4)}T00:00:00Z`) } });
  await demand(-5, 'accepted', second);
  await demand(-6, 'completed', best, { deleted: true, accepterShift: { shift: J._id } });   // permutation
  await demand(-7, 'completed', gone, { deleted: true });                                    // compte désactivé : compté, pas nommé
  await demand(-8, 'expired', null, { deleted: true });
  await demand(-1, 'open');                                                                  // passée, pas encore expirée par la tâche
  await demand(-9, 'cancelled');                                                             // annulée : ne compte pas
  await demand(-500, 'completed', second, { deleted: true });                                // hors période
  await demand(3, 'accepted', second);                                                       // à venir : pas « réalisé »
  await demand(4, 'open');

  const { status, body } = await get(`/stat/center/${center._id}`, best);
  assert.equal(status, 200);
  assert.deepEqual(body.totals, { replacements: 4, swaps: 1, unfilled: 2, upcomingOpen: 1, successRate: 71 });
  assert.deepEqual(body.topReplacers.map((r) => [r.lastName, r.count, r.rank]), [['Best', 2, 1], ['Second', 1, 2]]);
  assert.deepEqual(Object.keys(body.topReplacers[0]).sort(), ['_id', 'avatar', 'count', 'lastName', 'name', 'rank'], 'nothing else about a person');
  assert.deepEqual(body.mine, { replacements: 2, swaps: 1, points: -5 });
  assert.deepEqual(body.points, {
    average: 8.3, min: -5, max: 20,
    distribution: [{ value: -5, count: 1 }, { value: 10, count: 1 }, { value: 20, count: 1 }],
  });
  assert.deepEqual(body.topShift, { name: 'J', count: 7 }, 'shifts of the same name are added up');
  assert.equal(body.months.length, 6);
  assert.equal(body.months.at(-1).month, today.toString().slice(0, 7));
  assert.equal(body.weekdays.reduce((sum, w) => sum + w.count, 0), 7);
  assert.equal(body.center.members, 3);
});

test('startup admin accounts are not counted by the other statistics either', async (t) => {
  if (!available) return t.skip('MongoDB indisponible');
  const center = await makeCenter();
  const master = await makeUser(center._id, 'Chef', { isAdmin: true, adminType: 'master' });
  const total = async () => (await get('/stat')).body.data.totalUsers;
  const before = await total();

  await makeUser(center._id, 'Service', { points: Number.MAX_SAFE_INTEGER });
  const legacy = await makeUser(center._id, 'Ancien');
  await User.collection.updateOne({ _id: legacy._id }, { $unset: { points: '' } });   // un compte sans solde compte

  assert.equal(await total(), before + 1);
  assert.equal((await get('/center/users/count', master)).body[center._id], 2);
});

test('an empty center answers with zeros, and another center is refused', async (t) => {
  if (!available) return t.skip('MongoDB indisponible');
  const center = await makeCenter();
  const other = await makeCenter();
  const member = await makeUser(center._id, 'M');
  const outsider = await makeUser(other._id, 'O', { isAdmin: true, adminType: 'local' });
  const master = await makeUser(other._id, 'R', { isAdmin: true, adminType: 'master' });
  const path = `/stat/center/${center._id}`;

  assert.equal((await get(path)).status, 401);
  assert.equal((await get(path, outsider)).status, 403);
  assert.equal((await get('/stat')).status, 200, 'the public totals stay public');

  const empty = (await get(path, member)).body;
  assert.equal(empty.totals.successRate, null);
  assert.deepEqual(empty.topReplacers, []);
  assert.equal(empty.topShift, null);

  const asMaster = await get(path, master);
  assert.equal(asMaster.status, 200);
  assert.equal(asMaster.body.mine.points, null, 'not a member of this center');

  await Center.updateOne({ _id: center._id }, { deleted: true });
  assert.equal((await get(path, member)).status, 404);
});
