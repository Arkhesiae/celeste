/**
 * Les fichiers des avatars ne survivent pas à leur usage : remplacement, envoi refusé, recherche des orphelins.
 * Écrit dans le vrai dossier des avatars, uniquement des fichiers créés par le test (retirés à la fin) ; rien d'autre n'y est
 * supprimé.
 *
 *   node --test backend/test/avatar.db.test.js
 *
 * Nécessite un MongoDB local (TEST_AVATAR_MONGO_URI, par défaut mongodb://127.0.0.1:27017/celeste_test_avatar), supprimé à la
 * fin. Sans MongoDB joignable, les tests sont ignorés.
 */
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import path from 'path';
import multer from 'multer';
import mongoose from 'mongoose';
import User from '../models/User.js';
import { AVATARS_DIRECTORY } from '../config/paths.js';
import { updateAvatar } from '../services/user/user.profile.js';
import { errorHandler } from '../middleware/errorHandler.js';
import { findOrphanAvatarFiles } from '../services/user/user.avatarFile.js';

const URI = process.env.TEST_AVATAR_MONGO_URI || 'mongodb://127.0.0.1:27017/celeste_test_avatar';
let available = false;
const created = [];

before(async () => {
  if (!/test/i.test(new URL(URI).pathname))
    throw new Error(`TEST_AVATAR_MONGO_URI doit viser une base de test : ${URI}`);
  try {
    await mongoose.connect(URI, { serverSelectionTimeoutMS: 2500 });
    await mongoose.connection.dropDatabase();
    available = true;
  } catch {
    available = false;
  }
});

after(async () => {
  for (const file of created) fs.rmSync(file, { force: true });
  if (available) await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

let counter = 0;
/** Un fichier déjà reçu par multer, dans le dossier des avatars comme en production */
const upload = (extra = {}) => {
  fs.mkdirSync(AVATARS_DIRECTORY, { recursive: true });
  counter += 1;
  const filename = `avatar-${Date.now()}-${counter}.png`;
  const file = path.join(AVATARS_DIRECTORY, filename);
  fs.writeFileSync(file, 'x');
  created.push(file);
  return { filename, path: file, mimetype: 'image/png', size: 1, ...extra };
};
const exists = (file) => fs.existsSync(file.path);
const makeUser = () => {
  counter += 1;
  return User.create({ name: 'a', lastName: 'b', email: `avatar${counter}@x.fr`, password: 'x'.repeat(20) });
};

test('replacing an avatar removes the previous file, unless another account uses it', async (t) => {
  if (!available) return t.skip('MongoDB indisponible');
  const user = await makeUser();
  const [first, second, third] = [upload(), upload(), upload()];

  assert.equal(await updateAvatar(user._id, first), `/avatars/${first.filename}`);
  assert.equal(exists(first), true);
  await updateAvatar(user._id, second);
  assert.deepEqual([exists(first), exists(second)], [false, true]);

  await User.updateOne({ _id: (await makeUser())._id }, { avatar: `/avatars/${second.filename}` });
  await updateAvatar(user._id, third);
  assert.deepEqual([exists(second), exists(third)], [true, true]);
});

test('a file over the size limit is refused with a message in French', () => {
  const answer = {};
  const res = { status: (status) => Object.assign(answer, { status }) && res, json: (body) => (answer.body = body) };
  errorHandler(new multer.MulterError('LIMIT_FILE_SIZE'), {}, res);
  assert.equal(answer.status, 400);
  assert.deepEqual(answer.body, {
    error: 'Ce fichier est trop volumineux',
    message: 'Ce fichier est trop volumineux',
    code: 'LIMIT_FILE_SIZE',
  });
});

test('a refused upload leaves no file', async (t) => {
  if (!available) return t.skip('MongoDB indisponible');
  const user = await makeUser();
  const refused = [upload({ mimetype: 'text/html' }), upload({ size: 1e9 }), upload()];

  await assert.rejects(updateAvatar(user._id, refused[0]), { status: 400 });
  await assert.rejects(updateAvatar(user._id, refused[1]), { status: 400 });
  await assert.rejects(updateAvatar(new mongoose.Types.ObjectId(), refused[2]), { status: 404 });
  assert.deepEqual(refused.map(exists), [false, false, false]);
});

test('orphans are old uploads that no account names', async (t) => {
  if (!available) return t.skip('MongoDB indisponible');
  const user = await makeUser();
  const [used, orphan, recent] = [upload(), upload(), upload()];
  await User.updateOne({ _id: user._id }, { avatar: `/avatars/${used.filename}` });
  const old = new Date(Date.now() - 2 * 60 * 60 * 1000);
  for (const file of [used, orphan]) fs.utimesSync(file.path, old, old);

  const found = await findOrphanAvatarFiles();
  assert.deepEqual(
    [used, orphan, recent].map((file) => found.includes(file.filename)),
    [false, true, false],
  );
});
