/**
 * Tableau de service d'un jour (`getServiceBoard`) : par équipe puis par agent, avec la vacation tenue, la variation (VIC), le
 * remplacement ou la permutation, sur une base jetable.
 *
 *   node --test backend/test/serviceBoard.db.test.js
 *
 * Nécessite un MongoDB local en replica set (TEST_BOARD_MONGO_URI, par défaut mongodb://127.0.0.1:27017/celeste_test_board),
 * supprimé à la fin. Sans MongoDB joignable, les tests sont ignorés.
 */
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { Temporal } from '@js-temporal/polyfill';
import Center from '../models/Center.js';
import Team from '../models/Team.js';
import Shift from '../models/Shift.js';
import Rotation from '../models/Rotation.js';
import User from '../models/User.js';
import '../models/Variation.js';
import { getServiceBoard } from '../services/team/team.serviceBoard.js';
import { createDemand } from '../services/demand/demand.creation.js';
import { acceptDemand } from '../services/demand/demand.accept.js';
import { registerEntry } from '../services/calendarEntry/calendarEntry.register.js';

const URI = process.env.TEST_BOARD_MONGO_URI || 'mongodb://127.0.0.1:27017/celeste_test_board';
let available = false;

before(async () => {
  if (!/test/i.test(new URL(URI).pathname))
    throw new Error(`TEST_BOARD_MONGO_URI doit viser une base de test : ${URI}`);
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

/** Rotation J, K, repos : aujourd'hui T0 fait J, T1 fait K, T2 se repose. A (T0), B (T1), E (T2) */
async function setup() {
  const today = Temporal.Now.plainDateISO('Europe/Paris');
  const day = today.toString();
  const center = await Center.create({
    name: 'SB',
    OACI: new mongoose.Types.ObjectId().toString().slice(-8),
    type: 'app',
    timeZone: 'Europe/Paris',
    cycleAnchorDay: day,
  });
  const work = (name, order, start) =>
    Shift.create({ name, order, type: 'work', default: { startTime: start, endTime: '18:00', points: 10 } });
  const [J, K] = [await work('J', 0, '06:00'), await work('K', 1, '07:00')];
  const R = await Shift.create({
    name: 'R',
    order: 2,
    type: 'rest',
    default: { startTime: null, endTime: null, points: 0 },
  });
  await Rotation.create({ name: 'rot', centerId: center._id, days: [J._id, K._id, R._id], activationDays: [day] });

  const teams = [];
  for (let index = 0; index < 3; index++) {
    const offset = (3 - index) % 3;
    teams.push(
      await Team.create({
        name: `T${index}`,
        order: index,
        center: center._id,
        cycleOffset: offset,
        cycleStartDate: new Date(`${today.add({ days: offset })}T00:00:00Z`),
      }),
    );
  }
  const makeUser = (name, team) =>
    User.create({
      name,
      lastName: name,
      email: `${name}-${center._id}@example.com`,
      password: 'x',
      centerId: center._id,
      teams: [{ teamId: team._id, fromDay: '2020-01-01', toDay: null }],
    });
  const users = {
    A: await makeUser('A', teams[0]),
    B: await makeUser('B', teams[1]),
    E: await makeUser('E', teams[2]),
  };
  return { day, center, teams, users, shifts: { J, K } };
}

const names = (block) => block.members.map((member) => member.name);

test('seuls ceux qui travaillent sont listés, par équipe, avec la vacation de l’équipe en en-tête', async (t) => {
  if (!available) return t.skip('MongoDB indisponible');
  const { day, center } = await setup();

  const board = await getServiceBoard(center._id, day);
  assert.equal(board.date, day);
  assert.deepEqual(
    board.teams.map((block) => [block.team.name, block.shift.name, names(block)]),
    [
      ['T0', 'J', ['A']],
      ['T1', 'K', ['B']],
    ],
  ); // T2 se repose : absente
  assert.deepEqual([board.teams[0].members[0].shiftName, board.teams[0].members[0].isVic], ['J', false]);
});

test('VIC : l’agent est marqué, sa variation est lue', async (t) => {
  if (!available) return t.skip('MongoDB indisponible');
  const {
    day,
    center,
    teams,
    users: { A },
    shifts: { J },
  } = await setup();
  await registerEntry(A._id, day, { type: 'modification', entryType: 'vic', shiftId: J._id, teamId: teams[0]._id });

  const [first] = (await getServiceBoard(center._id, day)).teams;
  assert.deepEqual([first.members[0].isVic, first.members[0].variation], [true, 'vic']);
});

test('remplacement : le remplacé est listé avec son remplaçant, le remplaçant tient la vacation dans son équipe', async (t) => {
  if (!available) return t.skip('MongoDB indisponible');
  const {
    day,
    center,
    users: { A, E },
  } = await setup();
  const demand = await createDemand({ posterId: A._id, posterShift: { date: day }, points: 0, acceptedSwitches: [] });
  await acceptDemand(demand._id, E._id, { confirmed: true });

  const board = await getServiceBoard(center._id, day);
  const byName = Object.fromEntries(
    board.teams.flatMap((block) => block.members.map((member) => [member.name, [block.team.name, member]])),
  );
  assert.deepEqual(
    [byName.A[0], byName.A[1].isReplaced, byName.A[1].shiftName, byName.A[1].counterpart],
    ['T0', true, 'J', { name: 'E E', isSwitch: false }],
  );
  assert.deepEqual(
    [byName.E[0], byName.E[1].isReplaced, byName.E[1].shiftName, byName.E[1].counterpart?.name],
    ['T2', false, 'J', 'A A'],
  );
});

test('un centre inconnu est refusé', async (t) => {
  if (!available) return t.skip('MongoDB indisponible');
  await assert.rejects(getServiceBoard(new mongoose.Types.ObjectId().toString(), '2026-01-01'), { status: 404 });
});
