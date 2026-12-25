/**
 * Changer de mot de passe : la longueur minimale est la même partout, l'actuel est exigé par le serveur, et les autres sessions se
 * ferment (toutes après une réinitialisation).
 *
 *   node --test backend/test/passwordChange.db.test.js
 *
 * Nécessite un MongoDB local (TEST_PASSWORD_MONGO_URI, par défaut mongodb://127.0.0.1:27017/celeste_test_password), supprimé à la fin.
 * Sans MongoDB joignable, les tests sont ignorés.
 */
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import express from 'express';
import cookieParser from 'cookie-parser';
import bcrypt from 'bcrypt';
import mongoose from 'mongoose';
import User from '../models/User.js';
import routes from '../routes/index.js';
import { errorHandler } from '../middleware/errorHandler.js';

process.env.JWT_SECRET ??= 'test-secret';
process.env.JWT_REFRESH_SECRET ??= 'test-refresh-secret';
process.env.NODE_ENV = 'test';

const URI = process.env.TEST_PASSWORD_MONGO_URI || 'mongodb://127.0.0.1:27017/celeste_test_password';
let available = false;
let server;
let base;

before(async () => {
  if (!/test/i.test(new URL(URI).pathname))
    throw new Error(`TEST_PASSWORD_MONGO_URI doit viser une base de test : ${URI}`);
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
  app.use(cookieParser());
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

const post = (path, body = {}, { cookie, accessToken } = {}) =>
  fetch(base + path, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(cookie && { Cookie: cookie }),
      ...(accessToken && { Authorization: `Bearer ${accessToken}` }),
    },
    body: JSON.stringify(body),
  });

const makeUser = async (email, extra = {}) =>
  User.create({
    name: 'U',
    lastName: 'V',
    email,
    password: await bcrypt.hash('first-secret', 4),
    registrationStatus: 'verified',
    ...extra,
  });

/** Une session, comme un navigateur : son cookie et son jeton d'accès */
const login = async (email, password) => {
  const response = await post('/auth/login', { email, password });
  assert.equal(response.status, 200, `login ${password}`);
  return { cookie: response.headers.get('set-cookie').split(';')[0], accessToken: (await response.json()).accessToken };
};
const renews = async (session) => (await post('/auth/refresh', {}, session)).status === 200;

/** Deux sessions du même compte : les jetons sont datés à la seconde, deux connexions dans la même donneraient le même */
const twoSessions = async (email) => {
  const phone = await login(email, 'first-secret');
  await new Promise((resolve) => setTimeout(resolve, 1100));
  return { phone, desktop: await login(email, 'first-secret') };
};

test('changing a password needs the current one and a long enough new one, and closes the other sessions', async (t) => {
  if (!available) return t.skip('MongoDB indisponible');
  const user = await makeUser('change@x.fr');
  const { phone, desktop } = await twoSessions('change@x.fr');
  const change = async (body) => (await post('/auth/update-password', body, desktop)).status;

  assert.equal(await change({ newPassword: 'second-secret' }), 400, 'no current password');
  assert.equal(await change({ currentPassword: { $ne: null }, newPassword: 'second-secret' }), 400);
  assert.equal(await change({ currentPassword: 'wrong', newPassword: 'second-secret' }), 401);
  assert.equal(await change({ currentPassword: 'first-secret', newPassword: 'a' }), 400, 'too short');
  assert.ok(await bcrypt.compare('first-secret', (await User.findById(user._id)).password), 'nothing changed');
  assert.ok(await renews(phone));

  assert.equal(await change({ currentPassword: 'first-secret', newPassword: 'second-secret' }), 200);
  assert.equal(await renews(desktop), true, 'the session that made the change goes on');
  assert.equal(await renews(phone), false, 'the other one is closed');
  await login('change@x.fr', 'second-secret');
});

test('a reset needs a long enough password and closes every session', async (t) => {
  if (!available) return t.skip('MongoDB indisponible');
  await makeUser('reset@x.fr', {
    resetPasswordToken: 'reset-token',
    resetPasswordExpires: new Date(Date.now() + 3600_000),
  });
  const { phone, desktop } = await twoSessions('reset@x.fr');

  assert.equal((await post('/auth/reset-password', { token: 'reset-token', newPassword: 'short' })).status, 400);
  assert.ok(await renews(phone));

  assert.equal(
    (await post('/auth/reset-password', { token: 'reset-token', newPassword: 'second-secret' })).status,
    200,
  );
  assert.deepEqual([await renews(phone), await renews(desktop)], [false, false]);
  await login('reset@x.fr', 'second-secret');
});
