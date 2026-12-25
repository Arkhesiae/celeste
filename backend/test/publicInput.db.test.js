/**
 * Ce que les routes publiques d'authentification font d'une entrée mal formée :
 *  - un objet à la place d'un texte (`{ "$ne": null }` est un filtre MongoDB valide) est refusé avant toute requête : 400 ;
 *  - l'adresse e-mail suit la même règle dans les contrôleurs et dans le modèle, et une adresse piégée ne bloque pas le serveur.
 *
 *   node --test backend/test/publicInput.db.test.js
 *
 * Nécessite un MongoDB local (TEST_PUBLIC_INPUT_MONGO_URI, par défaut mongodb://127.0.0.1:27017/celeste_test_public_input), supprimé à
 * la fin. Sans MongoDB joignable, les tests qui en ont besoin sont ignorés.
 */
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import express from 'express';
import bcrypt from 'bcrypt';
import mongoose from 'mongoose';
import Center from '../models/Center.js';
import Otp from '../models/Otp.js';
import Team from '../models/Team.js';
import User, { LegacyUser } from '../models/User.js';
import routes from '../routes/index.js';
import { errorHandler } from '../middleware/errorHandler.js';
import { isValidEmail } from '../utils/validation.js';

process.env.JWT_SECRET ??= 'test-secret';
process.env.JWT_REFRESH_SECRET ??= 'test-refresh-secret';
process.env.NODE_ENV = 'test';
delete process.env.MAIL_SERVICE;

const URI = process.env.TEST_PUBLIC_INPUT_MONGO_URI || 'mongodb://127.0.0.1:27017/celeste_test_public_input';
const ANYTHING = { $ne: null };
let available = false;
let server;
let base;

before(async () => {
  if (!/test/i.test(new URL(URI).pathname))
    throw new Error(`TEST_PUBLIC_INPUT_MONGO_URI doit viser une base de test : ${URI}`);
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

const post = async (path, body) => {
  const response = await fetch(base + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  return { status: response.status, body: await response.json().catch(() => null) };
};

const makeCenter = () =>
  Center.create({
    name: 'P',
    OACI: new mongoose.Types.ObjectId().toString().slice(-8),
    type: 'app',
    timeZone: 'Europe/Paris',
  });

test('a password is reset with the token of the mail only, never with a query operator', async (t) => {
  if (!available) return t.skip('MongoDB indisponible');
  const { _id: centerId } = await makeCenter();
  const user = await User.create({
    name: 'U',
    lastName: 'V',
    email: 'victim@x.fr',
    password: await bcrypt.hash('secret-123', 4),
    registrationStatus: 'verified',
    centerId,
    resetPasswordToken: 'the-real-token',
    resetPasswordExpires: new Date(Date.now() + 3600_000),
  });

  for (const token of [ANYTHING, { $regex: '.' }, ['the-real-token'], null, undefined, '']) {
    assert.equal(
      (await post('/auth/reset-password', { token, newPassword: 'stolen-123' })).status,
      400,
      JSON.stringify(token),
    );
  }
  assert.ok(
    await bcrypt.compare('secret-123', (await User.findById(user._id)).password),
    'the password did not change',
  );

  assert.equal(
    (await post('/auth/reset-password', { token: 'the-real-token', newPassword: 'chosen-123' })).status,
    200,
  );
  assert.equal(
    (await post('/auth/login', { email: ' Victim@x.fr ', password: 'chosen-123' })).status,
    200,
    'spaces and capitals are still accepted',
  );
});

test('the other public account routes refuse an object in place of a text', async (t) => {
  if (!available) return t.skip('MongoDB indisponible');
  const { _id: center } = await makeCenter();
  await Team.create({ name: '3', center, order: 1 });
  await LegacyUser.collection.insertOne({ login: 'old', email: 'old@x.fr', compte: '12' });
  await Otp.create({ email: 'otp@x.fr', code: '123456', expiresAt: new Date(Date.now() + 60_000) });
  const recovery = {
    login: 'old',
    center: String(center),
    email: 'new@x.fr',
    password: 'secret-123',
    firstName: 'A',
    lastName: 'B',
    equipe: 3,
  };

  const refused = [
    ['/auth/login', { email: ANYTHING, password: 'x' }],
    ['/auth/reset-password-request', { email: ANYTHING }],
    ['/otp/send', { email: ANYTHING }],
    ['/otp/verify', { email: ANYTHING, otp: '123456' }],
    ['/otp/verify', { email: 'otp@x.fr', otp: ANYTHING }],
    ['/account-recovery/recover', { ...recovery, email: ANYTHING }],
    ['/account-recovery/recover', { ...recovery, center: ANYTHING }],
    ['/account-recovery/recover', { ...recovery, equipe: ANYTHING }],
  ];
  for (const [path, body] of refused)
    assert.equal((await post(path, body)).status, 400, `${path} ${JSON.stringify(body)}`);

  // les mêmes routes, avec ce que les pages envoient
  assert.equal((await post('/otp/verify', { email: 'otp@x.fr', otp: '123456' })).status, 200);
  assert.equal((await post('/account-recovery/recover', recovery)).status, 200, 'the page sends the team as a number');
});

test('the lookup of a legacy account returns what the page shows, nothing else', async (t) => {
  if (!available) return t.skip('MongoDB indisponible');
  const center = await Center.create({ name: 'L', OACI: 'LEGA', type: 'app', timeZone: 'Europe/Paris' });
  await LegacyUser.collection.insertOne({
    login: 'lookup',
    pass: 'old-secret',
    email: 'l@x.fr',
    tel: '0600000000',
    nom: 'N',
    prenom: 'P',
    centre: 'lega',
    equipe: 3,
    compte: 12,
  });
  const response = await fetch(`${base}/account-recovery/legacy-user?login=lookup&center=LEGA`);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {
    user: { prenom: 'P', nom: 'N', email: 'l@x.fr', compte: 12, equipe: 3 },
    newCenter: String(center._id),
  });
});

test('a sign-up accepts every address the form accepts, and a hostile one answers at once', async (t) => {
  if (!available) return t.skip('MongoDB indisponible');
  const { _id: centerId } = await makeCenter();
  const { _id: team } = await Team.create({ name: '1', center: centerId, order: 1 });
  const signUp = (email) =>
    post('/user/create', { name: 'A', lastName: 'B', password: 'secret-123', centerId, team, email });

  for (const email of ['jean+test@gmail.com', 'jean@celeste.info', 'jean.dupont@aviation-civile.gouv.fr']) {
    assert.equal((await signUp(email)).status, 200, email);
  }
  // l'ancien motif du modèle doublait de durée à chaque lettre ou presque : 30 lettres prenaient plus de 10 s
  const started = performance.now();
  await signUp(`${'a'.repeat(200)}!@b.co`);
  assert.ok(performance.now() - started < 2000, 'the server is not blocked');
  assert.equal((await signUp(`${'a'.repeat(300)}@b.co`)).status, 400, 'too long');
});

test('the controllers and the model share one email rule', () => {
  for (const email of [
    'jean+test@gmail.com',
    'jean@celeste.info',
    'a@b.fr',
    'sans-arobase',
    'a@b',
    'a b@c.fr',
    `${'a'.repeat(300)}@b.co`,
  ]) {
    const refused = Boolean(new User({ email }).validateSync(['email'])?.errors.email);
    assert.equal(refused, !isValidEmail(email), email);
  }
});
