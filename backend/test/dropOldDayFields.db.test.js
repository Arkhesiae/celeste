/**
 * Retrait des anciens champs `Date` (scripts/dropOldDayFields.js) : seulement si chaque document a son jour, sans toucher au reste.
 *
 *   node --test backend/test/dropOldDayFields.db.test.js
 *
 * Nécessite un MongoDB local (TEST_DROP_MONGO_URI, par défaut mongodb://127.0.0.1:27017/celeste_test_drop), supprimé à la fin.
 * Sans MongoDB joignable, les tests sont ignorés.
 */
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { analyseOldDayFields, dropOldDayFields } from '../scripts/lib/dropOldDayFields.js';

const URI = process.env.TEST_DROP_MONGO_URI || 'mongodb://127.0.0.1:27017/celeste_test_drop';
let available = false;

before(async () => {
  if (!/test/i.test(new URL(URI).pathname)) throw new Error(`TEST_DROP_MONGO_URI doit viser une base de test : ${URI}`);
  try {
    await mongoose.connect(URI, { serverSelectionTimeoutMS: 2500 });
    available = true;
  } catch {
    available = false;
  }
});

after(async () => {
  if (available) await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

const date = new Date('2026-05-04T00:00:00Z');
const day = '2026-05-04';
const all = (name) => mongoose.connection.db.collection(name).find({}, { projection: { _id: 0 } }).toArray();

const seed = async () => {
  await mongoose.connection.dropDatabase();
  const { db } = mongoose.connection;
  await db.collection('rotations').insertMany([{ name: 'A', activationDates: [date], activationDays: [day] }, { name: 'B', activationDates: [] }]);
  await db.collection('centers').insertOne({ name: 'C', cycleAnchorDate: date, cycleAnchorDay: day });
  await db.collection('teams').insertOne({ name: '1', cycleStartDate: date });
  await db.collection('users').insertMany([
    {
      name: 'U', personalData: { phoneNumber: '1', birthDate: date, birthDay: day },
      teams: [{ teamId: 1, fromDate: date, fromDay: day, toDate: null, toDay: null }, { teamId: 2, fromDate: date, fromDay: day, toDate: date, toDay: day }],
    },
    { name: 'V', personalData: { birthDate: null }, teams: [] },
  ]);
  await db.collection('substitutions').insertMany([
    { posterShift: { shift: 1, date, day }, accepterShift: { shift: 2, date, day } },
    { posterShift: { date, day }, accepterShift: null },
  ]);
  return db;
};

test('anciens champs retirés, jours et date de cycle des équipes gardés, relance sans effet', async (t) => {
  if (!available) return t.skip('MongoDB injoignable');
  await seed();
  for (let pass = 0; pass < 2; pass++) {
    await dropOldDayFields();
    assert.deepEqual((await analyseOldDayFields()).filter(({ present, missing }) => present || missing), []);
    assert.deepEqual(await all('rotations'), [{ name: 'A', activationDays: [day] }, { name: 'B' }]);
    assert.deepEqual(await all('centers'), [{ name: 'C', cycleAnchorDay: day }]);
    assert.deepEqual(await all('teams'), [{ name: '1', cycleStartDate: date }]);
    assert.deepEqual(await all('users'), [
      { name: 'U', personalData: { phoneNumber: '1', birthDay: day }, teams: [{ teamId: 1, fromDay: day, toDay: null }, { teamId: 2, fromDay: day, toDay: day }] },
      { name: 'V', personalData: {}, teams: [] },
    ]);
    assert.deepEqual(await all('substitutions'), [
      { posterShift: { shift: 1, day }, accepterShift: { shift: 2, day } }, { posterShift: { day }, accepterShift: null },
    ]);
  }
});

test('un seul jour manquant, dans n’importe quel champ : rien n’est retiré', async (t) => {
  if (!available) return t.skip('MongoDB injoignable');
  const holes = [
    ['rotations', { name: 'A' }, { $set: { activationDays: [] } }],
    ['centers', {}, { $unset: { cycleAnchorDay: '' } }],
    ['users', { name: 'U' }, { $unset: { 'personalData.birthDay': '' } }],
    ['users', { name: 'U' }, { $unset: { 'teams.0.fromDay': '' } }],
    ['users', { name: 'U' }, { $set: { 'teams.1.toDay': null } }],
    ['substitutions', { accepterShift: null }, { $unset: { 'posterShift.day': '' } }],
    ['substitutions', { accepterShift: { $ne: null } }, { $unset: { 'accepterShift.day': '' } }],
  ];
  for (const [collection, filter, update] of holes) {
    const db = await seed();
    await db.collection(collection).updateOne(filter, update);
    const before = await Promise.all(['rotations', 'centers', 'users', 'substitutions'].map(all));
    await assert.rejects(dropOldDayFields(), /Jours manquants/);
    assert.deepEqual(await Promise.all(['rotations', 'centers', 'users', 'substitutions'].map(all)), before);
  }
});
