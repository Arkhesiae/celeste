/**
 * Routes des tickets, appelées comme le fait le front : ce que chaque action change, et ce qui est refusé (400, 403, 404).
 * Les envois sont simulés (console).
 *
 *   node --test backend/test/ticketRoutes.db.test.js
 *
 * Nécessite un MongoDB local (TEST_TICKETS_MONGO_URI, par défaut mongodb://127.0.0.1:27017/celeste_test_tickets), supprimé à la
 * fin. Sans MongoDB joignable, les tests sont ignorés.
 */
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import express from 'express';
import bcrypt from 'bcrypt';
import mongoose from 'mongoose';
import Center from '../models/Center.js';
import Ticket from '../models/Ticket.js';
import User from '../models/User.js';
import routes from '../routes/index.js';
import { errorHandler } from '../middleware/errorHandler.js';
import { generateAccessToken } from '../services/auth/auth.refreshToken.js';

process.env.JWT_SECRET ??= 'test-secret';
process.env.JWT_REFRESH_SECRET ??= 'test-refresh-secret';
process.env.NODE_ENV = 'test';
delete process.env.MAIL_SERVICE;

const URI = process.env.TEST_TICKETS_MONGO_URI || 'mongodb://127.0.0.1:27017/celeste_test_tickets';
let available = false;
let server;
let base;
let center;
let tokens;

const account = (email, extra) =>
  User.create({
    name: 'U',
    lastName: 'V',
    email,
    password: bcrypt.hashSync('x', 4),
    registrationStatus: 'verified',
    centerId: center._id,
    ...extra,
  });
const tokenOf = ({ _id, isAdmin, adminType, centerId, email }) =>
  generateAccessToken({ userId: _id, isAdmin, adminType, centerId, email });

before(async () => {
  if (!/test/i.test(new URL(URI).pathname))
    throw new Error(`TEST_TICKETS_MONGO_URI doit viser une base de test : ${URI}`);
  try {
    await mongoose.connect(URI, { serverSelectionTimeoutMS: 2500 });
    await mongoose.connection.dropDatabase();
    available = true;
  } catch {
    available = false;
    return;
  }
  center = await Center.create({
    name: 'T',
    OACI: new mongoose.Types.ObjectId().toString().slice(-8),
    type: 'app',
    timeZone: 'Europe/Paris',
  });
  tokens = {
    master: tokenOf(await account('master@x.fr', { isAdmin: true, adminType: 'master' })),
    local: tokenOf(await account('local@x.fr', { isAdmin: true, adminType: 'local' })),
    member: tokenOf(await account('member@x.fr')),
  };
  const app = express();
  app.use(express.json());
  app.use('/api', routes);
  app.use(errorHandler);
  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, resolve));
  base = `http://127.0.0.1:${server.address().port}/api/ticket`;
});

after(async () => {
  if (server) await new Promise((resolve) => server.close(resolve));
  if (available) await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

const call = async (method, path, { body, as } = {}) => {
  const response = await fetch(base + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(as && { Authorization: `Bearer ${tokens[as]}` }) },
    ...(body !== undefined && { body: JSON.stringify(body) }),
  });
  return { status: response.status, body: await response.json().catch(() => null) };
};

const form = () => ({
  type: 'assistance',
  subject: 'S',
  email: 'someone@x.fr',
  message: 'M',
  centerId: String(center._id),
});
const makeTicket = (extra) =>
  Ticket.create({
    title: 'T',
    content: 'C',
    type: 'assistance',
    centerId: center._id,
    senderEmail: 'someone@x.fr',
    ...extra,
  });

test('a ticket is created without an account, and a malformed one is refused before any write', async (t) => {
  if (!available) return t.skip('MongoDB indisponible');
  const created = await call('POST', '/create', { body: form() });
  assert.equal(created.status, 201);
  assert.equal(created.body.title, 'S');

  const count = await Ticket.countDocuments();
  for (const field of Object.keys(form())) {
    for (const value of [undefined, '', '  ', { $ne: null }]) {
      const { status } = await call('POST', '/create', { body: { ...form(), [field]: value } });
      assert.equal(status, 400, `${field}: ${JSON.stringify(value)}`);
    }
  }
  assert.equal((await call('POST', '/create', { body: { ...form(), type: 'unknown' } })).status, 400);
  assert.equal((await call('POST', '/create')).status, 400, 'no body');
  assert.equal(await Ticket.countDocuments(), count);
});

test('the administrator of the center reads, answers, closes, archives and restores a ticket', async (t) => {
  if (!available) return t.skip('MongoDB indisponible');
  const { _id: id } = await makeTicket();
  const as = 'local';

  assert.ok((await call('GET', '?archived=false', { as })).body.some((ticket) => ticket._id === String(id)));
  assert.equal((await call('PUT', `/${id}/read`, { as })).body.isRead, true);

  for (const content of [undefined, '', '   ', { a: 1 }]) {
    assert.equal((await call('POST', `/${id}/reply`, { as, body: { content } })).status, 400, JSON.stringify(content));
  }
  const replied = await call('POST', `/${id}/reply`, { as, body: { content: ' Bonjour ' } });
  assert.equal(replied.status, 200);
  assert.equal(replied.body.replySent, true);
  assert.deepEqual(
    replied.body.replies.map((reply) => reply.content),
    ['Bonjour'],
  );

  for (const ticketStatus of [undefined, 'unknown', { $ne: null }]) {
    assert.equal(
      (await call('POST', `/status/${id}`, { as, body: { ticketStatus } })).status,
      400,
      JSON.stringify(ticketStatus),
    );
  }
  assert.equal((await call('PUT', `/${id}/archive`, { as })).status, 400, 'only a closed ticket is archived');
  assert.equal((await call('POST', `/status/${id}`, { as, body: { ticketStatus: 'closed' } })).body.status, 'closed');
  assert.equal((await call('PUT', `/${id}/archive`, { as })).body.archived, true);
  assert.ok((await call('GET', '?archived=true', { as })).body.some((ticket) => ticket._id === String(id)));
  assert.equal((await call('PUT', `/${id}/restore`, { as })).body.archived, false);
});

test('the route refuses who may not act and an id that names no ticket', async (t) => {
  if (!available) return t.skip('MongoDB indisponible');
  const { _id: id } = await makeTicket();
  const missing = new mongoose.Types.ObjectId();

  assert.equal((await call('PUT', `/${id}/read`)).status, 401);
  assert.equal((await call('POST', `/${id}/reply`, { as: 'member', body: { content: 'x' } })).status, 403);
  assert.equal((await call('DELETE', `/${id}`, { as: 'local' })).status, 403, 'deletion is for the main admin');
  for (const as of ['local', 'master']) {
    assert.equal((await call('PUT', '/not-an-id/read', { as })).status, 400, as);
    assert.equal((await call('PUT', `/${missing}/read`, { as })).status, 404, as);
  }

  // Le ticket existe : le 404 vient bien de la route retirée
  assert.equal((await call('PUT', `/${id}/reply-sent`, { as: 'master' })).status, 404);
  assert.equal((await call('DELETE', `/${id}`, { as: 'master' })).status, 200);
  assert.equal(await Ticket.findById(id), null);
});
