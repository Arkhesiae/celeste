/**
 * Accès aux routes qui désignent quelque chose par un id :
 *  - toute route qui porte un tel paramètre refuse l'administrateur d'un autre centre (une route ajoutée sans garde fait échouer le
 *    test ; les exceptions voulues sont listées avec leur raison) ;
 *  - annuler une demande ou écrire à l'administration à son sujet est réservé aux personnes concernées et à l'administrateur.
 *
 *   node --test backend/test/routeAccess.db.test.js
 *
 * Nécessite un MongoDB local en replica set (TEST_ROUTE_ACCESS_MONGO_URI, par défaut
 * mongodb://127.0.0.1:27017/celeste_test_route_access), supprimé à la fin. Sans MongoDB joignable, les tests sont ignorés.
 */
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import express from 'express';
import mongoose from 'mongoose';
import { Temporal } from '@js-temporal/polyfill';
import apiRoutes from '../routes/index.js';
import { errorHandler } from '../middleware/errorHandler.js';
import { generateAccessToken } from '../services/auth/auth.refreshToken.js';

process.env.JWT_SECRET ??= 'test-secret';
process.env.JWT_REFRESH_SECRET ??= 'test-refresh-secret';
process.env.NODE_ENV = 'test';
delete process.env.MAIL_SERVICE;

const URI = process.env.TEST_ROUTE_ACCESS_MONGO_URI || 'mongodb://127.0.0.1:27017/celeste_test_route_access';
let available = false;
let server;
let base;

before(async () => {
  if (!/test/i.test(new URL(URI).pathname))
    throw new Error(`TEST_ROUTE_ACCESS_MONGO_URI doit viser une base de test : ${URI}`);
  try {
    await mongoose.connect(URI, { serverSelectionTimeoutMS: 2500 });
    await mongoose.connection.dropDatabase();
    await Promise.all(
      Object.values(mongoose.connection.models).map((model) => model.createCollection().catch(() => {})),
    );
    available = true;
  } catch {
    available = false;
    return;
  }
  const app = express();
  app.use(express.json());
  app.use('/api', apiRoutes);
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

const id = () => new mongoose.Types.ObjectId();
const ids = {
  centerA: id(),
  centerB: id(),
  team: id(),
  rotation: id(),
  shift: id(),
  demand: id(),
  ticket: id(),
  banner: id(),
};
const person = (centerId, extra = {}) => ({ _id: id(), centerId, ...extra });
const people = {
  outsiderAdmin: person(ids.centerB, { isAdmin: true, adminType: 'local' }),
  member: person(ids.centerA),
  poster: person(ids.centerA),
  accepter: person(ids.centerA),
  admin: person(ids.centerA, { isAdmin: true, adminType: 'local' }),
  master: person(ids.centerB, { isAdmin: true, adminType: 'master' }),
};
const day = Temporal.Now.plainDateISO('Europe/Paris').add({ days: 6 }).toString();

/** Deux centres, et dans le premier de quoi désigner chaque sorte de ressource ; une demande acceptée de `poster` par `accepter` */
async function seed() {
  const db = mongoose.connection;
  for (const { name } of await db.db.listCollections().toArray()) await db.collection(name).deleteMany({});
  await db.collection('centers').insertMany([
    { _id: ids.centerA, name: 'A', OACI: 'AAAA', type: 'app', timeZone: 'Europe/Paris' },
    { _id: ids.centerB, name: 'B', OACI: 'BBBB', type: 'app', timeZone: 'Europe/Paris' },
  ]);
  await db.collection('users').insertMany(
    Object.entries(people).map(([name, fields]) => ({
      name,
      lastName: 'T',
      email: `${name.toLowerCase()}@access.fr`,
      password: 'x'.repeat(20),
      registrationStatus: 'verified',
      isActive: true,
      isAdmin: false,
      points: 10,
      teams: [],
      ...fields,
    })),
  );
  await db.collection('teams').insertOne({ _id: ids.team, name: 'T', center: ids.centerA, order: 1, deleted: false });
  await db.collection('shifts').insertOne({
    _id: ids.shift,
    name: 'J',
    order: 1,
    type: 'work',
    variations: [],
    default: { startTime: '07:00', endTime: '15:00', points: 10 },
  });
  await db
    .collection('rotations')
    .insertOne({ _id: ids.rotation, name: 'R', centerId: ids.centerA, days: [ids.shift], activationDays: [] });
  await db.collection('substitutions').insertOne({
    _id: ids.demand,
    posterId: people.poster._id,
    accepterId: people.accepter._id,
    centerId: ids.centerA,
    type: 'substitution',
    status: 'accepted',
    deleted: false,
    dependsOn: [],
    acceptanceDependsOn: [],
    acceptedSwitches: [],
    points: 0,
    mailStatus: 'pending',
    posterShift: { shift: ids.shift, teamId: ids.team, day },
  });
  await db.collection('tickets').insertOne({
    _id: ids.ticket,
    title: 't',
    content: 'c',
    type: 'assistance',
    adminType: 'local',
    centerId: ids.centerA,
    senderEmail: 'x@y.fr',
    status: 'open',
    replies: [],
  });
  await db.collection('publicannouncements').insertOne({
    _id: ids.banner,
    title: 't',
    message: 'm',
    centerId: ids.centerA,
    isGlobal: false,
    isActive: true,
    isPermanent: false,
    acknowledgedBy: [],
  });
  await db.collection('rules').insertOne({
    name: 'Mailing administration',
    description: 'd',
    defaultValue: { enabled: true, emails: ['administration@access.fr'] },
    overrides: [],
    isLocked: false,
  });
}

const call = async (who, method, url, body = {}) => {
  const caller = people[who];
  const token = generateAccessToken({
    userId: caller._id,
    isAdmin: !!caller.isAdmin,
    adminType: caller.adminType,
    centerId: caller.centerId,
  });
  const response = await fetch(base + url, {
    method,
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: method === 'GET' ? undefined : JSON.stringify(body),
  });
  return { status: response.status, body: await response.json().catch(() => null) };
};

// ── Couverture des gardes ────────────────────────────────────────────────────

/** Les routeurs de l'API et leur adresse (les routes de développement, réservées au master hors production, sont à part) */
const ROUTERS = {
  announcement: '/announcement',
  banner: '/banner',
  calendarEntry: '/calendar-entry',
  center: '/center',
  centerTransfer: '/center-transfer',
  demand: '/demand',
  message: '/message',
  rotation: '/rotation',
  rule: '/rule',
  stat: '/stat',
  team: '/team',
  ticket: '/ticket',
  user: '/user',
};
/** Paramètres qui ne désignent rien qu'une garde de centre protège */
const NOT_A_RESOURCE = ['date', 'email', 'name', 'occurrenceId', 'publicCenterId'];
/** Routes sans garde de centre sur leur id, et pourquoi */
const UNGUARDED = {
  'POST /banner/:id/acknowledge': "chacun ne marque lue qu'à son propre nom (une bannière globale n'a pas de centre)",
  'POST /center-transfer/:userId/accept':
    "réservée à l'administrateur du centre d'arrivée, pas à celui du compte : contrôlé par le service",
};
const RESOURCE_OF_FILE = {
  banner: ids.banner,
  demand: ids.demand,
  rotation: ids.rotation,
  team: ids.team,
  ticket: ids.ticket,
};

test('every route that names something by an id refuses the administrator of another center', async (t) => {
  if (!available) return t.skip('MongoDB indisponible');
  await seed();
  const open = [];
  let checked = 0;
  for (const [file, mount] of Object.entries(ROUTERS)) {
    const { default: router } = await import(`../routes/${file}.routes.js`);
    for (const layer of router.stack.filter((candidate) => candidate.route)) {
      const { path } = layer.route;
      const params = [...path.matchAll(/:(\w+)/g)].map((match) => match[1]);
      if (params.every((param) => NOT_A_RESOURCE.includes(param))) continue;
      for (const method of Object.keys(layer.route.methods).map((name) => name.toUpperCase())) {
        const key = `${method} ${mount}${path}`;
        if (UNGUARDED[key]) continue;
        const url =
          mount +
          path.replace(/:(\w+)/g, (_, param) => {
            if (param === 'centerId') return String(ids.centerA);
            if (param === 'userId' || param === 'memberId' || (param === 'id' && file === 'user'))
              return String(people.poster._id);
            if (param === 'id' && file === 'message') return String(id());
            if (param === 'id') return String(RESOURCE_OF_FILE[file]);
            if (param === 'occurrenceId') return String(id());
            if (param === 'date') return day;
            if (param === 'name') return 'x';
            throw new Error(`${key} : paramètre « ${param} » inconnu, choisir sa garde (middleware/centerAuth.js)`);
          });
        const { status } = await call('outsiderAdmin', method, url);
        checked++;
        if (status !== 403) open.push(`${key} -> ${status}`);
      }
    }
  }
  assert.deepEqual(open, []);
  assert.ok(checked > 60, `${checked} routes contrôlées`);
});

// ── Actions réservées aux personnes concernées par une demande ───────────────

const statusOf = async () =>
  (await mongoose.connection.collection('substitutions').findOne({ _id: ids.demand })).status;

test('only the author of a demand, or an administrator, may cancel it (S4)', async (t) => {
  if (!available) return t.skip('MongoDB indisponible');
  for (const who of ['member', 'accepter', 'outsiderAdmin']) {
    await seed();
    const { status } = await call(who, 'POST', `/demand/${ids.demand}/cancel`);
    assert.deepEqual([who, status, await statusOf()], [who, 403, 'accepted'], 'refused and nothing written');
  }
  for (const who of ['poster', 'admin', 'master']) {
    await seed();
    const { status } = await call(who, 'POST', `/demand/${ids.demand}/cancel`);
    assert.deepEqual([who, status, await statusOf()], [who, 200, 'cancelled']);
  }
  await seed();
  assert.equal((await call('member', 'POST', `/demand/${id()}/cancel`)).status, 404, 'unknown demand');
});

test('only the author or the accepter of a demand, or an administrator, may mail the administration about it (S4)', async (t) => {
  if (!available) return t.skip('MongoDB indisponible');
  const mailStatus = async () =>
    (await mongoose.connection.collection('substitutions').findOne({ _id: ids.demand })).mailStatus;
  for (const who of ['member', 'outsiderAdmin']) {
    await seed();
    const { status } = await call(who, 'POST', `/demand/${ids.demand}/send-email`);
    assert.deepEqual([who, status, await mailStatus()], [who, 403, 'pending']);
  }
  for (const who of ['poster', 'accepter', 'admin', 'master']) {
    await seed();
    const { status, body } = await call(who, 'POST', `/demand/${ids.demand}/send-email`);
    assert.deepEqual([who, status, await mailStatus()], [who, 200, 'sent'], body?.message);
  }
});

test('a list of demands is recategorized for the people of their center only', async (t) => {
  if (!available) return t.skip('MongoDB indisponible');
  await seed();
  const recategorize = (who, demandIds) => call(who, 'POST', '/demand/recategorize', { demandIds });
  assert.equal((await recategorize('outsiderAdmin', [ids.demand])).status, 403);
  assert.equal((await recategorize('member', [{ $ne: null }])).status, 400);
  assert.equal((await recategorize('member', [ids.demand, id()])).status, 404, 'one unknown demand');
  for (const who of ['member', 'master']) {
    const { status, body } = await recategorize(who, [ids.demand]);
    assert.deepEqual([who, status, body.categorizedDemands.length], [who, 200, 1]);
  }
});

// ── Adresses qui nomment un utilisateur ─────────────────────────────────────

/** Un virement et une entrée de calendrier propres à `poster`, et d'autres propres à `admin` : on voit à qui sont les réponses */
async function seedOwnData() {
  await seed();
  const db = mongoose.connection;
  const transfer = (sender, receiver, amount) => ({
    _id: id(),
    sender: people[sender]._id,
    receiver: people[receiver]._id,
    amount,
    type: 'transfer',
    status: 'completed',
    createdAt: new Date(),
  });
  await db.collection('transactions').insertMany([transfer('poster', 'member', 3), transfer('admin', 'accepter', 7)]);
  const entry = (who, comment) => ({
    userId: people[who]._id,
    centerId: ids.centerA,
    date: day,
    active: true,
    type: 'assignment',
    subType: 'training',
    comment,
    shiftData: { shift: null },
  });
  await db.collection('calendarentries').insertMany([entry('poster', 'of poster'), entry('admin', 'of admin')]);
}

test("reading the history or the calendar entries of a user returns that user's, to them and to their administrators", async (t) => {
  if (!available) return t.skip('MongoDB indisponible');
  await seedOwnData();
  const reads = {
    history: [`/user/${people.poster._id}/transactions`, (body) => body.map((transfer) => transfer.amount)],
    entries: [`/calendar-entry/${people.poster._id}?date=${day}`, (body) => body.map((entry) => entry.comment)],
  };
  const expected = { history: [3], entries: ['of poster'] };
  for (const [name, [url, pick]] of Object.entries(reads)) {
    for (const who of ['poster', 'admin', 'master']) {
      const { status, body } = await call(who, 'GET', url);
      assert.deepEqual([name, who, status, pick(body)], [name, who, 200, expected[name]]);
    }
    for (const who of ['member', 'accepter', 'outsiderAdmin']) {
      assert.equal((await call(who, 'GET', url)).status, 403, `${name} ${who}`);
    }
  }
  // l'administrateur lit les siennes à sa propre adresse
  assert.deepEqual(
    (await call('admin', 'GET', `/user/${people.admin._id}/transactions`)).body.map((transfer) => transfer.amount),
    [7],
  );
});

test('a points transfer always leaves the account of whoever sends the request', async (t) => {
  if (!available) return t.skip('MongoDB indisponible');
  await seed();
  const points = async () =>
    Object.fromEntries(
      (await mongoose.connection.collection('users').find().toArray()).map((user) => [user.name, user.points]),
    );
  const before_ = await points();
  const send = (who, url) =>
    fetch(base + url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${generateAccessToken({ userId: people[who]._id, isAdmin: !!people[who].isAdmin, adminType: people[who].adminType, centerId: people[who].centerId })}`,
        'Content-Type': 'application/json',
      },
      // un émetteur glissé dans le corps ne change rien
      body: JSON.stringify({ fromUserId: String(people.poster._id), toUserId: String(people.accepter._id), amount: 2 }),
    });
  // l'ancienne adresse ne mène plus à rien : les gardes de rôle du routeur répondent 403 avant le 404 que seul le master atteint
  for (const [who, status] of [
    ['poster', 403],
    ['admin', 403],
    ['master', 404],
  ]) {
    assert.equal((await send(who, `/user/${people.poster._id}/points/transfer`)).status, status, `old address, ${who}`);
  }
  assert.deepEqual(await points(), before_);
  assert.equal((await send('admin', '/user/points/transfer')).status, 200);
  assert.deepEqual(await points(), { ...before_, admin: before_.admin - 2, accepter: before_.accepter + 2 });
});

// ── Listes sans id dans l'adresse : elles se limitent au centre de l'appelant ──

test('an administrator reads the announcements of their center and the global ones, without the addresses of other centers', async (t) => {
  if (!available) return t.skip('MongoDB indisponible');
  await seed();
  const sent = (title, centerId, isGlobal) => ({
    title,
    message: 'message',
    centerId,
    isGlobal,
    testMode: false,
    sentAt: new Date(),
    results: { total: 2, sent: 1, failed: 1, errors: [{ email: `${title}@echec.fr`, error: 'x' }] },
  });
  await mongoose.connection
    .collection('announcements')
    .insertMany([
      sent('ofA', String(ids.centerA), false),
      sent('ofB', String(ids.centerB), false),
      sent('global', null, true),
    ]);
  const read = async (who) => {
    const history = await call(who, 'GET', '/announcement/history');
    assert.equal(history.status, 200, who);
    const titles = history.body.history.map((announcement) => announcement.title).sort();
    const addresses = (list) =>
      list
        .flatMap((announcement) => (announcement.results.errors ?? []).map((failure) => failure.email.split('@')[0]))
        .sort();
    return {
      titles,
      total: history.body.pagination.total,
      addresses: addresses(history.body.history),
    };
  };

  assert.deepEqual(await read('admin'), { titles: ['global', 'ofA'], total: 2, addresses: ['ofA'] });
  assert.deepEqual(await read('outsiderAdmin'), { titles: ['global', 'ofB'], total: 2, addresses: ['ofB'] });
  const everything = ['global', 'ofA', 'ofB'];
  assert.deepEqual(await read('master'), { titles: everything, total: 3, addresses: everything });
  assert.equal((await call('member', 'GET', '/announcement/history')).status, 403);
});

test('contact messages, which belong to no center, are read by the master administrator only', async (t) => {
  if (!available) return t.skip('MongoDB indisponible');
  await seed();
  const message = id();
  await mongoose.connection.collection('messages').insertOne({
    _id: message,
    title: 't',
    content: 'c',
    type: 'assistance',
    senderEmail: 'x@y.fr',
    receiverId: people.master._id,
    isRead: false,
  });
  const isRead = async () => (await mongoose.connection.collection('messages').findOne({ _id: message })).isRead;
  for (const who of ['member', 'admin', 'outsiderAdmin']) {
    assert.equal((await call(who, 'GET', '/message')).status, 403, `${who} list`);
    assert.equal((await call(who, 'PUT', `/message/${message}/read`)).status, 403, `${who} mark as read`);
  }
  assert.equal(await isRead(), false);
  assert.equal((await call('master', 'GET', '/message')).body.length, 1);
  assert.equal((await call('master', 'PUT', `/message/${message}/read`)).status, 200);
  assert.equal(await isRead(), true);
});
