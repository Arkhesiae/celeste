/**
 * Creation d'un tour de service : une demande mal formee est refusee (400) sans rien ecrire, et la modification d'un jour
 * applique le meme controle.
 *
 *   node --test backend/test/rotationCreate.db.test.js
 *
 * Necessite un MongoDB local (TEST_ROTATION_CREATE_MONGO_URI, par defaut mongodb://127.0.0.1:27017/celeste_test_rotation_create),
 * supprime a la fin. Sans MongoDB joignable, les tests sont ignores.
 */
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import Rotation from '../models/Rotation.js';
import Shift from '../models/Shift.js';
import Variation from '../models/Variation.js';
import { createRotation } from '../services/rotation/rotation.create.js';
import { renameRotation, updateDayInRotation } from '../services/rotation/rotation.update.js';

const URI = process.env.TEST_ROTATION_CREATE_MONGO_URI || 'mongodb://127.0.0.1:27017/celeste_test_rotation_create';
let available = false;

before(async () => {
  if (!/test/i.test(new URL(URI).pathname))
    throw new Error(`TEST_ROTATION_CREATE_MONGO_URI doit viser une base de test : ${URI}`);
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

const hours = { startTime: '07:00', endTime: '15:00', endsNextDay: false };
const work = (extra = {}) => ({
  name: 'J1',
  type: 'work',
  optional: false,
  default: { ...hours },
  variations: [{ name: 'A', ...hours }],
  ...extra,
});
// La forme envoyee par le front pour un jour de repos
const rest = {
  name: 'R1',
  type: 'rest',
  default: { points: 0, startTime: null, endTime: null, endsNextDay: false },
  order: 2,
};
const counts = () => Promise.all([Rotation, Shift, Variation].map((model) => model.countDocuments()));
const centerId = new mongoose.Types.ObjectId();

test('a malformed rotation is refused and writes nothing', async (t) => {
  if (!available) return t.skip('MongoDB indisponible');
  const initial = await counts();
  const badDays = [
    null,
    work({ name: ' ' }),
    work({ name: 5 }),
    work({ type: 'holiday' }),
    work({ default: undefined }),
    work({ default: { startTime: '25:00', endTime: '15:00' } }),
    work({ default: { ...hours, endsNextDay: 'oui' } }),
    work({ optional: 'oui' }),
    work({ default: { ...hours, points: -1 } }),
    work({ default: { ...hours, points: 31 } }),
    work({ default: { ...hours, points: 2.5 } }),
    work({ default: { ...hours, points: '12' } }),
    work({ variations: 'A' }),
    work({ variations: [null] }),
    work({ variations: [{ ...hours }] }),
    work({ variations: [{ name: 'B', startTime: '07:00' }] }),
  ];
  const bad = [
    {},
    { name: 'R' },
    { name: 'R', days: [] },
    { name: 'R', days: 'J1' },
    { name: { a: 1 }, days: [work()] },
    // Le premier jour est valide : il ne doit pas etre enregistre pour autant
    ...badDays.map((day) => ({ name: 'R', days: [work(), day] })),
  ];

  for (const payload of bad) {
    await assert.rejects(createRotation(payload, centerId), { status: 400 }, JSON.stringify(payload));
  }
  assert.deepEqual(await counts(), initial);
});

test('a work day keeps its hours and variations, a rest day has neither', async (t) => {
  if (!available) return t.skip('MongoDB indisponible');
  const created = await createRotation(
    { name: 'R', days: [work(), { ...rest, default: { ...hours }, variations: [{ name: 'A', ...hours }] }] },
    centerId,
  );
  const [first, second] = await Promise.all(created.days.map((id) => Shift.findById(id).lean()));

  assert.equal(first.default.startTime, '07:00');
  assert.equal(first.variations.length, 1);
  assert.deepEqual([second.default.startTime, second.default.endTime, second.default.points], [null, null, 0]);
  assert.deepEqual(second.variations, []);
  await createRotation({ name: 'R2', days: [rest] }, centerId);
});

test('a refused day update or rename changes nothing', async (t) => {
  if (!available) return t.skip('MongoDB indisponible');
  const created = await createRotation({ name: 'R', days: [work()] }, centerId);
  const shift = await Shift.findById(created.days[0]).lean();
  const initial = await counts();
  const update = (extra) => updateDayInRotation(created._id, work({ _id: String(shift._id), order: 1, ...extra }));

  await assert.rejects(updateDayInRotation(created._id, undefined), { status: 400 });
  await assert.rejects(update({ _id: 'abc' }), { status: 400 });
  await assert.rejects(update({ type: undefined }), { status: 400 });
  await assert.rejects(update({ order: 'first' }), { status: 400 });
  await assert.rejects(update({ variations: [{ name: 'B', startTime: '7h', endTime: '15:00' }] }), { status: 400 });
  await assert.rejects(renameRotation(created._id, { name: { a: 1 } }), { status: 400 });
  assert.deepEqual(await counts(), initial);

  // Sans position, le jour garde la sienne
  await update({ order: undefined, name: 'J2', variations: [] });
  const saved = await Shift.findById(shift._id).lean();
  assert.deepEqual([saved.name, saved.order], ['J2', 1]);
});

test('a work day is worth the chosen points (10 by default), and so are its variations', async (t) => {
  if (!available) return t.skip('MongoDB indisponible');
  const created = await createRotation(
    {
      name: 'P',
      days: [
        work(),
        work({ name: 'J2', default: { ...hours, points: 0 } }),
        work({ name: 'J3', default: { ...hours, points: 17 } }),
      ],
    },
    centerId,
  );
  const read = async (id) => {
    const shift = await Shift.findById(id).populate('variations').lean();
    return [shift.default.points, ...shift.variations.map((variation) => variation.points)];
  };
  assert.deepEqual(await Promise.all(created.days.map(read)), [
    [10, 10],
    [0, 0],
    [17, 17],
  ]);

  const id = created.days[2];
  const shift = await Shift.findById(id).lean();
  const update = (extra) => updateDayInRotation(created._id, work({ _id: String(id), order: 3, ...extra }));
  const kept = { _id: String(shift.variations[0]), name: 'A', ...hours };

  // Sans points reçus, le jour garde les siens ; les points envoyés sur une variante sont ignorés
  await update({
    variations: [
      { ...kept, points: 3 },
      { name: 'B', ...hours },
    ],
  });
  assert.deepEqual(await read(id), [17, 17, 17]);
  await update({ default: { ...hours, points: 4 }, variations: [kept] });
  assert.deepEqual(await read(id), [4, 4]);

  await update({ type: 'rest' });
  assert.deepEqual(await read(id), [0]);
  await update({ variations: [] });
  assert.deepEqual(await read(id), [10]);
});
