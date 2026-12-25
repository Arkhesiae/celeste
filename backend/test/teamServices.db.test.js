/**
 * Services d'équipe : une équipe supprimée ne se rejoint pas, les déplacements dans le cycle (échange, refus, rien à faire, retour
 * arrière, et seuls ceux qui tiennent encore l'équipe sont touchés), la lecture de la vacation d'une équipe, les équipes affichées au
 * profil et les limites de la grille.
 *
 *   node --test backend/test/teamServices.db.test.js
 *
 * Nécessite un MongoDB local en replica set (TEST_TEAM_SERVICES_MONGO_URI, par défaut
 * mongodb://127.0.0.1:27017/celeste_test_team_services), supprimé à la fin. Sans MongoDB joignable, les tests sont ignorés.
 */
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import Center from '../models/Center.js';
import Team from '../models/Team.js';
import User from '../models/User.js';
import Rotation from '../models/Rotation.js';
import Shift from '../models/Shift.js';
import '../models/Variation.js';
import { createTeamShiftReader } from '../services/planning/planning.teamShift.js';
import { activationAt, activationTimelineOf, findLatestRotation } from '../services/rotation/rotation.timeline.js';
import { Assignment } from '../models/CalendarEntry.js';
import DayComment from '../models/DayComment.js';
import { holdsAnyTeamFrom } from '../services/team/team.segments.js';
import { setTeamCyclePosition } from '../services/team/team.cyclePosition.js';
import { getTeamGrid } from '../services/team/team.grid.js';
import { deleteTeam, previewTeamDeletion } from '../services/team/team.delete.js';
import { requiredTeamCount } from '../services/team/team.staffing.js';
import { assignTeamToUser } from '../services/user/user.team.js';
import { createUserService } from '../services/user/user.create.js';
import { getUserTeamOccurrences, getUsersGroupedByTeam } from '../services/user/user.teamRead.js';
import { getTeamAtDay } from '../services/team/team.atDay.js';
import { todayIn } from '../utils/dates/plainDate.js';

const URI = process.env.TEST_TEAM_SERVICES_MONGO_URI || 'mongodb://127.0.0.1:27017/celeste_test_team_services';
let available = false;
const today = todayIn('Europe/Paris');
const day = (offset) => today.add({ days: offset }).toString();
const occurrence = (teamId, from, to = null) => ({ teamId, fromDay: day(from), toDay: to === null ? null : day(to) });

before(async () => {
  if (!/test/i.test(new URL(URI).pathname))
    throw new Error(`TEST_TEAM_SERVICES_MONGO_URI doit viser une base de test : ${URI}`);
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

let counter = 0;
const makeUser = (centerId, label, teams) => {
  counter += 1;
  return User.create({
    name: label,
    lastName: 'T',
    email: `s${counter}@x.fr`,
    password: 'x'.repeat(20),
    registrationStatus: 'verified',
    centerId,
    teams,
  });
};
const makeCenter = () =>
  Center.create({
    name: `S${(counter += 1)}`,
    OACI: new mongoose.Types.ObjectId().toString().slice(-8),
    type: 'app',
    timeZone: 'Europe/Paris',
  });

test('holdsAnyTeamFrom: what counts is the team one actually holds, not an occurrence without an end', () => {
  const [a, b] = ['a'.repeat(24), 'b'.repeat(24)];
  const holds = (teams) => holdsAnyTeamFrom(teams, [a], day(0));
  assert.equal(holds([occurrence(a, -60)]), true, 'current member');
  assert.equal(holds([occurrence(b, -60), occurrence(a, 10)]), true, 'future member');
  assert.equal(holds([occurrence(b, -60), occurrence(a, 5, 8)]), true, 'future reinforcement');
  assert.equal(holds([occurrence(a, -60), occurrence(b, -3, 4)]), true, 'back after a reinforcement elsewhere');
  assert.equal(holds([occurrence(a, -60), occurrence(b, -30)]), false, 'replaced by a newer team');
  assert.equal(holds([occurrence(a, -60), occurrence(null, -5)]), false, 'left');
  assert.equal(holds([occurrence(b, -60), occurrence(a, -20, -10)]), false, 'reinforcement over');
  assert.equal(holds([]), false);
});

test('a deleted team cannot be joined, by a team change or at sign-up', async (t) => {
  if (!available) return t.skip('MongoDB indisponible');
  const center = await makeCenter();
  const live = await Team.create({ name: '1', center: center._id });
  const gone = await Team.create({ name: '2', center: center._id, deleted: true });
  const user = await makeUser(center._id, 'u', [occurrence(live._id, -10)]);

  for (const confirmed of [false, true]) {
    await assert.rejects(
      assignTeamToUser(String(user._id), { teamId: String(gone._id), fromDate: day(1) }, { confirmed }),
      { status: 404 },
    );
  }
  assert.equal((await User.findById(user._id)).teams.length, 1);

  const signUp = { name: 'N', lastName: 'M', email: 'new@x.fr', password: 'x'.repeat(10), centerId: center._id };
  await assert.rejects(createUserService({ ...signUp, team: String(gone._id), approved: true }), { status: 404 });
  assert.equal(await User.countDocuments({ email: 'new@x.fr' }), 0);
  await createUserService({ ...signUp, team: String(live._id), approved: true });
  assert.equal(await User.countDocuments({ email: 'new@x.fr' }), 1);
});

test('moving a team cleans its current and future members, never its former ones', async (t) => {
  if (!available) return t.skip('MongoDB indisponible');
  const center = await makeCenter();
  const teams = [];
  for (const name of ['1', '2', '3', '4']) teams.push(await Team.create({ name, center: center._id }));
  const [t1, t2] = teams;
  await setTeamCyclePosition(String(t1._id), { day: 1, date: day(0), confirmed: true });

  const histories = {
    current: [occurrence(t1._id, -60)],
    future: [occurrence(t2._id, -60), occurrence(t1._id, 10)],
    replaced: [occurrence(t1._id, -60), occurrence(t2._id, -30)],
    left: [occurrence(t1._id, -60), occurrence(null, -5)],
  };
  const entries = {};
  for (const [label, history] of Object.entries(histories)) {
    const user = await makeUser(center._id, label, history);
    entries[label] = await Assignment.create({
      userId: user._id,
      centerId: center._id,
      date: day(20),
      subType: 'training',
      shiftData: { shift: new mongoose.Types.ObjectId(), team: t1._id },
    });
  }

  const preview = await setTeamCyclePosition(String(t1._id), { day: 2, date: day(0) });
  assert.equal(preview.needsApproval, true);
  assert.deepEqual(preview.members.map((m) => m.name.split(' ')[0]).sort(), ['current', 'future']);

  const applied = await setTeamCyclePosition(String(t1._id), { day: 2, date: day(0), confirmed: true });
  assert.equal(applied.deactivated, 2);
  const active = {};
  for (const [label, entry] of Object.entries(entries)) active[label] = (await Assignment.findById(entry._id)).active;
  assert.deepEqual(active, { current: false, future: false, replaced: true, left: true });
});

test('the grid refuses an invalid or too long period before building it', async (t) => {
  if (!available) return t.skip('MongoDB indisponible');
  const center = await makeCenter();
  const team = await Team.create({ name: '1', center: center._id });
  const refused = (from, to) =>
    assert.rejects(getTeamGrid(String(team._id), from, to), { status: 400 }, `${from} → ${to}`);
  await refused('2026-02-30', '2026-03-02');
  await refused('2026-03-02', '2026-03-01');
  await refused('nope', '2026-03-01');
  await refused('2026-01-01', '2026-04-04'); // 94 days
  const started = Date.now();
  await refused('0001-01-01', '9999-12-31');
  assert.ok(Date.now() - started < 500, 'refused without listing millions of days');
  assert.equal(Object.keys((await getTeamGrid(String(team._id), '2026-01-01', '2026-04-03')).teamShifts).length, 0); // 93 days, accepted
});

test('a day with only a comment gets a grid cell that carries it', async (t) => {
  if (!available) return t.skip('MongoDB indisponible');
  const center = await makeCenter();
  const team = await Team.create({ name: '1', center: center._id });
  const member = await makeUser(center._id, 'noted', [occurrence(team._id, -5)]);
  await DayComment.create({ userId: member._id, date: day(1), comment: 'rendez-vous' });

  const {
    members: [row],
  } = await getTeamGrid(String(team._id), day(0), day(2));
  assert.deepEqual(
    row.days.map((cell) => [cell.date, cell.comment, cell.commentOnly]),
    [[day(1), 'rendez-vous', true]],
  );
});

test('the rotation in force: the latest activation on or before the day, the last one of a shared day', () => {
  const [first, second, third] = [
    { name: 'a', activationDays: ['2026-01-01', '2026-03-01'] },
    { name: 'b', activationDays: ['2026-02-01'] },
    { name: 'c', activationDays: ['2026-02-01'] },
  ];
  const timeline = activationTimelineOf([first, second, third]);
  const nameAt = (key) => activationAt(timeline, key)?.rotation.name ?? null;
  assert.deepEqual(['2025-12-31', '2026-01-01', '2026-01-31', '2026-02-01', '2026-02-28', '2026-03-01'].map(nameAt), [
    null,
    'a',
    'a',
    'c',
    'c',
    'a',
  ]);
});

test('the team shift reader serves many days, together and one after the other, and agrees with the active rotation', async (t) => {
  if (!available) return t.skip('MongoDB indisponible');
  const center = await Center.create({
    name: 'R',
    OACI: new mongoose.Types.ObjectId().toString().slice(-8),
    type: 'app',
    timeZone: 'Europe/Paris',
    cycleAnchorDay: '2026-01-01',
  });
  const shifts = [];
  for (const name of ['J1', 'J2', 'N1', 'N2']) {
    shifts.push(
      (
        await Shift.create({
          name,
          order: shifts.length + 1,
          type: 'work',
          default: { startTime: '07:00', endTime: '15:00', points: 1 },
        })
      )._id,
    );
  }
  const rotation = (name, days, from) => Rotation.create({ name, centerId: center._id, days, activationDays: [from] });
  await rotation('first', shifts.slice(0, 2), '2026-01-01');
  await rotation('second', shifts.slice(2), '2026-01-04');
  await rotation('shared day', shifts.slice(0, 1), '2026-01-04'); // old data: two activations on one day
  const team = { _id: new mongoose.Types.ObjectId(), center: center._id, cycleOffset: 0 };

  const read = createTeamShiftReader();
  const keys = ['2025-12-31', '2026-01-01', '2026-01-02', '2026-01-03', '2026-01-04', '2026-01-05'];
  const names = (results) => results.map((shift) => shift?.name ?? null);
  const expected = [null, 'J1', 'J2', 'J1', 'J1', 'J1'];
  assert.deepEqual(names(await Promise.all(keys.map((key) => read(team, key)))), expected, 'together');
  const oneByOne = [];
  for (const key of keys) oneByOne.push(await read(team, key)); // the cached reads are awaited again
  assert.deepEqual(names(oneByOne), expected, 'one after the other');
  assert.equal(
    (await findLatestRotation(center._id, '2026-01-04')).name,
    'shared day',
    'the same pick as the planning',
  );
  assert.equal(await read({ ...team, cycleOffset: undefined }, '2026-01-02'), null, 'a team without a position');
  assert.equal(await read({ _id: team._id }, '2026-01-02'), null, 'a team without a center');
});

test('cycle moves: first positions, taken day, swap, nothing to do, and a failed write changes nothing', async (t) => {
  if (!available) return t.skip('MongoDB indisponible');
  const center = await makeCenter();
  const teams = [];
  for (const name of ['1', '2', '3']) teams.push(await Team.create({ name, center: center._id }));
  const [a, b, c] = teams.map((team) => String(team._id));
  const offsets = async () =>
    (await Team.find({ center: center._id }).sort({ name: 1 })).map((team) => team.cycleOffset ?? null);
  const move = (teamId, position, extra = {}) =>
    setTeamCyclePosition(teamId, { day: position, date: day(0), ...extra });

  await move(a, 1);
  assert.equal((await Center.findById(center._id)).cycleAnchorDay, day(0), 'the first position creates the anchor');
  await assert.rejects(move(b, 1), { status: 400, code: 'CYCLE_POSITION_TAKEN' });
  await assert.rejects(move(b, 1, { swap: true }), { status: 400 }, 'nothing to swap with');
  await move(b, 2);
  assert.deepEqual(await offsets(), [0, 2, null]);
  assert.equal((await move(a, 1)).unchanged, true);
  await assert.rejects(move(c, 4), { status: 400 }, 'three teams: three days');

  const member = await makeUser(center._id, 'member', [occurrence(teams[0]._id, -30)]);
  const entry = await Assignment.create({
    userId: member._id,
    centerId: center._id,
    date: day(5),
    subType: 'training',
    shiftData: { shift: new mongoose.Types.ObjectId(), team: teams[0]._id },
  });

  const realBulkWrite = Team.bulkWrite;
  Team.bulkWrite = async () => {
    throw new Error('forced failure');
  };
  try {
    await assert.rejects(move(a, 2, { swap: true, confirmed: true }), /forced failure/);
  } finally {
    Team.bulkWrite = realBulkWrite;
  }
  assert.deepEqual(await offsets(), [0, 2, null]);
  assert.equal((await Assignment.findById(entry._id)).active, true, 'the cleanup was rolled back with the positions');

  const swapped = await move(a, 2, { swap: true, confirmed: true });
  assert.equal(swapped.swappedWith, '2');
  assert.equal(swapped.deactivated, 1);
  assert.deepEqual(await offsets(), [2, 0, null]);
});

test('the current teams of the profile follow the same rule as the planning', async (t) => {
  if (!available) return t.skip('MongoDB indisponible');
  const center = await makeCenter();
  const [a, b, c] = await Promise.all(['a', 'b', 'c'].map((name) => Team.create({ name, center: center._id })));
  const gone = await Team.create({ name: 'gone', center: center._id, deleted: true });
  const read = async (teams) => {
    const user = await makeUser(center._id, 'card', teams);
    const card = await getUserTeamOccurrences(String(user._id));
    return {
      permanent: card.permanentTeam?.teamName ?? null,
      reinforcement: card.temporaryTeam?.teamName ?? null,
      next: card.nextOccurrences.map((o) => o.teamName),
      all: card.allOccurrences.map((o) => o.teamName),
      planning: getTeamAtDay((await User.findById(user._id)).teams, today)?.teamId.toString() ?? null,
    };
  };

  const simple = await read([occurrence(a._id, -60), occurrence(b._id, -3, 4), occurrence(c._id, 10)]);
  assert.deepEqual(
    [simple.permanent, simple.reinforcement, simple.next, simple.all],
    ['a', 'b', ['c'], ['a', 'b', 'c']],
  );

  // two periods of a kind start the same day: the first of the list, as in the planning
  const permanentTie = await read([occurrence(a._id, -60), occurrence(b._id, -5), occurrence(c._id, -5)]);
  assert.equal(permanentTie.permanent, 'b');
  assert.equal(permanentTie.planning, String(b._id));
  assert.deepEqual(permanentTie.all, ['a', 'b', 'c'], 'both stay listed, in order');
  const reinforcementTie = await read([occurrence(a._id, -60), occurrence(b._id, -2, 3), occurrence(c._id, -2, 6)]);
  assert.equal(reinforcementTie.reinforcement, 'b');
  assert.equal(reinforcementTie.planning, String(b._id));

  const left = await read([occurrence(a._id, -60), occurrence(null, -5)]);
  assert.deepEqual([left.permanent, left.all, left.planning], [null, ['a'], null]);
  const back = await read([occurrence(null, -5), occurrence(b._id, -5)]);
  assert.equal(back.permanent, 'b', 'a team starting the day of the marker wins over it');

  // a deleted team is not listed: the previous permanent team is shown (the planning still follows the deleted one)
  const withDeleted = await read([occurrence(a._id, -60), occurrence(gone._id, -5)]);
  assert.deepEqual([withDeleted.permanent, withDeleted.all], ['a', ['a']]);
});

test('a new team from a day that already has one of the same kind replaces it', async (t) => {
  if (!available) return t.skip('MongoDB indisponible');
  const center = await makeCenter();
  const [a, b, c, d] = await Promise.all(['a', 'b', 'c', 'd'].map((name) => Team.create({ name, center: center._id })));
  const user = await makeUser(center._id, 'same', [occurrence(a._id, -60)]);
  const assign = (team, from, to, options = {}) =>
    assignTeamToUser(
      String(user._id),
      { teamId: String(team._id), fromDate: day(from), ...(to === undefined ? {} : { toDate: day(to) }) },
      { confirmed: true, ...options },
    );
  const stored = async () =>
    (await User.findById(user._id)).teams.map((o) => [String(o.teamId ?? 'none'), o.fromDay, o.toDay ?? null]);
  const id = (team) => String(team._id);
  const ownerOn = async (offset) =>
    getTeamAtDay((await User.findById(user._id)).teams, day(offset))?.teamId.toString() ?? null;

  await assign(b, 0);
  const second = await assign(c, 0);
  assert.deepEqual(
    second.changes.map((x) => [x.from, x.to, x.oldTeam, x.newTeam]),
    [[day(0), null, id(b), id(c)]],
    'the change is reported',
  );
  assert.equal(await ownerOn(0), id(c));
  assert.deepEqual(
    await stored(),
    [
      [id(a), day(-60), null],
      [id(c), day(0), null],
    ],
    'the replaced one is gone, the past one stays',
  );

  // same team again: nothing changes and nothing piles up
  assert.deepEqual((await assign(c, 0)).changes, []);
  assert.equal((await stored()).length, 2);

  // a reinforcement does not replace the permanent team of that day, nor the other way round
  await assign(b, 0, 6);
  assert.deepEqual((await stored()).slice(1), [
    [id(c), day(0), null],
    [id(b), day(0), day(6)],
  ]);
  await assign(d, 0, 2);
  assert.deepEqual(
    (await stored()).slice(1),
    [
      [id(c), day(0), null],
      [id(d), day(0), day(2)],
    ],
    'one reinforcement from that day: the new one, with its own end',
  );
  assert.deepEqual([await ownerOn(0), await ownerOn(3)], [id(d), id(c)]);
  await assign(a, 0);
  assert.deepEqual(
    (await stored()).map((o) => o[0]),
    [id(a), id(d), id(a)],
    'the reinforcement survives a permanent change',
  );

  // pairs already stored are cleaned up by the next assignment from that day
  await User.updateOne(
    { _id: user._id },
    { teams: [occurrence(a._id, -60), occurrence(b._id, 5), occurrence(c._id, 5), occurrence(d._id, 9)] },
  );
  await assign(d, 5);
  assert.deepEqual(
    await stored(),
    [
      [id(a), day(-60), null],
      [id(d), day(9), null],
      [id(d), day(5), null],
    ],
    'other start days are left alone',
  );

  // the "no team" marker is not an assignment: it stays, and the team of the same day wins over it
  await User.updateOne({ _id: user._id }, { teams: [occurrence(a._id, -60), occurrence(null, 0)] });
  await assign(b, 0);
  await assign(c, 0);
  assert.deepEqual(await stored(), [
    [id(a), day(-60), null],
    ['none', day(0), null],
    [id(c), day(0), null],
  ]);
  assert.equal(await ownerOn(0), id(c));

  // together with an explicit replacement of another occurrence
  await User.updateOne(
    { _id: user._id },
    { teams: [occurrence(a._id, -60), occurrence(b._id, 4), occurrence(c._id, 8)] },
  );
  const planned = (await User.findById(user._id)).teams.find((o) => o.fromDay === day(8));
  await assign(d, 4, undefined, { replaceOccurrenceId: String(planned._id) });
  assert.deepEqual(await stored(), [
    [id(a), day(-60), null],
    [id(d), day(4), null],
  ]);

  // the past stays protected: a start day in the past cannot be used to replace what was in force then
  await User.updateOne({ _id: user._id }, { teams: [occurrence(a._id, -60), occurrence(b._id, -10)] });
  await assert.rejects(assign(c, -10), { status: 400, code: 'TEAM_CHANGE_PAST' });
  assert.deepEqual(await stored(), [
    [id(a), day(-60), null],
    [id(b), day(-10), null],
  ]);
  // ... but a running reinforcement can be given a new end from its own start day, when no past day changes
  await User.updateOne({ _id: user._id }, { teams: [occurrence(a._id, -60), occurrence(b._id, -3, 2)] });
  const extended = await assign(b, -3, 7);
  assert.deepEqual(
    extended.changes.map((x) => [x.from, x.to]),
    [[day(3), day(7)]],
  );
  assert.deepEqual(await stored(), [
    [id(a), day(-60), null],
    [id(b), day(-3), day(7)],
  ]);
});

test('replacing a team of the same day asks for confirmation when something would be cancelled, and writes nothing before it', async (t) => {
  if (!available) return t.skip('MongoDB indisponible');
  const center = await makeCenter();
  const [a, b, c] = await Promise.all(['a', 'b', 'c'].map((name) => Team.create({ name, center: center._id })));
  const user = await makeUser(center._id, 'preview', [occurrence(a._id, -60), occurrence(b._id, 2)]);
  const entry = await Assignment.create({
    userId: user._id,
    centerId: center._id,
    date: day(5),
    subType: 'training',
    shiftData: { shift: new mongoose.Types.ObjectId(), team: b._id },
  });
  const before_ = JSON.stringify((await User.findById(user._id)).teams);
  const change = { teamId: String(c._id), fromDate: day(2) };

  const preview = await assignTeamToUser(String(user._id), change);
  assert.equal(preview.needsApproval, true);
  assert.deepEqual(
    [preview.changes[0].oldTeam, preview.changes[0].newTeam, preview.changes[0].entries.length],
    [String(b._id), String(c._id), 1],
  );
  assert.equal(JSON.stringify((await User.findById(user._id)).teams), before_);
  assert.equal((await Assignment.findById(entry._id)).active, true);

  await assignTeamToUser(String(user._id), change, { confirmed: true });
  assert.equal((await Assignment.findById(entry._id)).active, false);
  assert.equal((await User.findById(user._id)).teams.length, 2);
});

test('after any sequence of assignments the latest one is in force, with one occurrence of a kind per start day', async (t) => {
  if (!available) return t.skip('MongoDB indisponible');
  const center = await makeCenter();
  const teams = await Promise.all(['a', 'b', 'c'].map((name) => Team.create({ name, center: center._id })));
  let seed = 4242;
  const rnd = (n) => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return Math.floor(seed / 65536) % n;
  };
  let checked = 0;
  for (let history = 0; history < 25; history++) {
    const user = await makeUser(center._id, `r${history}`, [occurrence(teams[0]._id, -60)]);
    for (let step = 0; step < 14; step++) {
      const team = teams[rnd(3)];
      const from = rnd(4) * 2; // few start days: many collisions
      const bounded = rnd(2) === 0;
      await assignTeamToUser(
        String(user._id),
        { teamId: String(team._id), fromDate: day(from), ...(bounded ? { toDate: day(from + rnd(6)) } : {}) },
        { confirmed: true },
      );
      const occurrences = (await User.findById(user._id)).teams;
      const keys = occurrences.map((o) => `${o.fromDay}|${o.toDay ? 'reinforcement' : 'permanent'}`);
      assert.equal(new Set(keys).size, keys.length, `history ${history} step ${step}: ${keys.join(', ')}`);
      const reinforced = occurrences.some((o) => o.toDay && o.fromDay <= day(from) && o.toDay >= day(from));
      if (bounded || !reinforced) {
        assert.equal(
          getTeamAtDay(occurrences, day(from))?.teamId.toString(),
          String(team._id),
          `history ${history} step ${step}: the assignment is in force on its first day`,
        );
        checked++;
      }
    }
  }
  assert.ok(checked > 200, `${checked}`);
});

test('deleting a team keeps the past, removes it from today and cleans only the days it was held', async (t) => {
  if (!available) return t.skip('MongoDB indisponible');
  const center = await makeCenter();
  const teams = [];
  for (const name of ['gone', 'other', 'later']) teams.push(await Team.create({ name, center: center._id }));
  const [gone, other, later] = teams;

  const histories = {
    current: [occurrence(gone._id, -60)],
    reinforcing: [occurrence(other._id, -60), occurrence(gone._id, -2, 5)],
    future: [occurrence(other._id, -60), occurrence(gone._id, 10), occurrence(later._id, 30)],
    former: [occurrence(gone._id, -60), occurrence(other._id, -30)],
  };
  const users = {};
  const entries = {};
  for (const [label, history] of Object.entries(histories)) {
    users[label] = await makeUser(center._id, label, history);
    for (const offset of [-1, 3, 20, 40]) {
      entries[`${label} ${offset}`] = await Assignment.create({
        userId: users[label]._id,
        centerId: center._id,
        date: day(offset),
        subType: 'training',
        shiftData: { shift: new mongoose.Types.ObjectId(), team: gone._id },
      });
    }
  }
  const stored = async () =>
    JSON.stringify((await User.find({ centerId: center._id }).sort({ _id: 1 }).lean()).map((u) => u.teams));
  const beforePreview = await stored();

  const preview = await previewTeamDeletion(String(gone._id));
  const entryDays = (member) => member.entries.map((e) => e.date).sort();
  assert.deepEqual(preview.members.map((m) => m.name.split(' ')[0]).sort(), ['current', 'future', 'reinforcing']);
  assert.equal(preview.shortage, null, 'no rotation: nothing needs the team');
  assert.deepEqual(Object.fromEntries(preview.members.map((m) => [m.name.split(' ')[0], m.leftWithoutTeam])), {
    current: true,
    reinforcing: false,
    future: false,
  });
  const previewed = Object.fromEntries(preview.members.map((m) => [m.name.split(' ')[0], entryDays(m)]));
  assert.deepEqual(previewed, { current: [day(3), day(20), day(40)], reinforcing: [day(3)], future: [day(20)] });
  assert.equal(await stored(), beforePreview, 'the preview writes nothing');
  assert.equal((await Team.findById(gone._id)).deleted, false);

  const result = await deleteTeam(String(gone._id));
  assert.deepEqual([result.members, result.deactivated], [3, 5]);
  assert.equal((await Team.findById(gone._id)).deleted, true);

  const teamOn = async (label, offset) => {
    const found = getTeamAtDay((await User.findById(users[label]._id)).teams, day(offset));
    return found ? teams.find((team) => String(team._id) === String(found.teamId)).name : null;
  };
  const history = async (label) => Promise.all([-40, -1, 0, 3, 8, 20, 40].map((offset) => teamOn(label, offset)));
  assert.deepEqual(await history('current'), ['gone', 'gone', null, null, null, null, null]);
  assert.deepEqual(await history('reinforcing'), ['other', 'gone', 'other', 'other', 'other', 'other', 'other']);
  assert.deepEqual(await history('future'), ['other', 'other', 'other', 'other', 'other', 'other', 'later']);
  assert.deepEqual(await history('former'), ['gone', 'other', 'other', 'other', 'other', 'other', 'other']);

  const inactive = [];
  for (const [key, entry] of Object.entries(entries))
    if (!(await Assignment.findById(entry._id)).active) inactive.push(key);
  assert.deepEqual(inactive.sort(), ['current 20', 'current 3', 'current 40', 'future 20', 'reinforcing 3']);

  await assert.rejects(deleteTeam(String(gone._id)), { status: 404 });
  await assert.rejects(previewTeamDeletion(String(gone._id)), { status: 404 });
});

test('a team a rotation needs can only be deleted by the master admin, who acknowledges the gap', async (t) => {
  if (!available) return t.skip('MongoDB indisponible');
  const center = await makeCenter();
  const teams = [];
  for (const name of ['1', '2', '3', '4']) teams.push(await Team.create({ name, center: center._id }));
  const rotation = (length, activation) =>
    Rotation.create({
      name: `r${length}`,
      centerId: center._id,
      days: Array.from({ length }, () => new mongoose.Types.ObjectId()),
      activationDays: [day(activation)],
    });
  const local = { userId: String(new mongoose.Types.ObjectId()), adminType: 'local' };
  const master = { userId: String(new mongoose.Types.ObjectId()), adminType: 'master' };

  // Un tour passé de 6 jours ne compte plus ; celui en vigueur a 3 jours : une des 4 équipes est en trop
  await rotation(6, -90);
  await rotation(3, -10);
  assert.equal(await requiredTeamCount(center._id, day(0)), 3);
  assert.equal((await previewTeamDeletion(String(teams[3]._id), { actor: local })).shortage, null);
  await deleteTeam(String(teams[3]._id), { actor: local });

  // Plus aucune équipe en trop
  await assert.rejects(previewTeamDeletion(String(teams[2]._id), { actor: local }), {
    status: 403,
    code: 'TEAM_NEEDED_BY_ROTATION',
  });
  await assert.rejects(deleteTeam(String(teams[2]._id), { actor: local, acknowledgeShortage: true }), { status: 403 });
  assert.deepEqual((await previewTeamDeletion(String(teams[2]._id), { actor: master })).shortage, {
    teamsAfter: 2,
    requiredTeams: 3,
  });
  await assert.rejects(deleteTeam(String(teams[2]._id), { actor: master }), {
    status: 400,
    code: 'TEAM_SHORTAGE_NOT_ACKNOWLEDGED',
  });
  assert.equal((await Team.findById(teams[2]._id)).deleted, false);
  await deleteTeam(String(teams[2]._id), { actor: master, acknowledgeShortage: true });
  assert.equal((await Team.findById(teams[2]._id)).deleted, true);

  // Un tour à venir compte aussi
  await rotation(5, 30);
  assert.equal(await requiredTeamCount(center._id, day(0)), 5);
});

test('the member list by team leaves deleted teams out, without bringing back an older team', async (t) => {
  if (!available) return t.skip('MongoDB indisponible');
  const center = await makeCenter();
  const live = await Team.create({ name: 'live', center: center._id });
  const gone = await Team.create({ name: 'gone', center: center._id, deleted: true });
  // Données anciennes : toujours rattaché à une équipe supprimée, après avoir été dans une autre
  await makeUser(center._id, 'stale', [occurrence(live._id, -60), occurrence(gone._id, -30)]);

  const grouped = await getUsersGroupedByTeam(String(center._id));
  assert.deepEqual(
    grouped.map((team) => [team.teamName, team.users.length]),
    [['live', 0]],
  );
});
