/**
 * Mails branchés : mutation acceptée, accusé de réception d'un ticket, tour de service programmé ou retiré, et ce que fait un envoi
 * qui échoue. Les envois sont simulés (console), sauf pour l'échec (SMTP sur un port fermé).
 *
 *   node --test backend/test/wiredMails.db.test.js
 *
 * Necessite un MongoDB local en replica set (TEST_MAILS_MONGO_URI, par defaut mongodb://127.0.0.1:27017/celeste_test_mails), supprime a la fin.
 * Sans MongoDB joignable, les tests sont ignores.
 */
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import Center from '../models/Center.js';
import Rotation from '../models/Rotation.js';
import Ticket from '../models/Ticket.js';
import User from '../models/User.js';
import { notifyCenterTransferAccepted } from '../services/email/email.centerTransfer.js';
import { notifyRotationChange } from '../services/email/email.rotationChange.js';
import { notifyTicketReceived } from '../services/email/email.ticketReceived.js';
import { createNewTicket } from '../services/ticket/ticket.create.js';
import { getAllTickets } from '../services/ticket/ticket.read.js';
import { sendTicketReply } from '../services/ticket/ticket.reply.js';
import { requestPasswordReset } from '../services/auth/auth.passwordReset.js';
import { updateActivationDate } from '../services/rotation/rotation.activation.js';

delete process.env.MAIL_SERVICE;
process.env.NODE_ENV = 'test';

const URI = process.env.TEST_MAILS_MONGO_URI || 'mongodb://127.0.0.1:27017/celeste_test_mails';
let available = false;
const logs = [];
const realLog = console.log;

before(async () => {
  if (!/test/i.test(new URL(URI).pathname))
    throw new Error(`TEST_MAILS_MONGO_URI doit viser une base de test : ${URI}`);
  try {
    await mongoose.connect(URI, { serverSelectionTimeoutMS: 2500 });
    await mongoose.connection.dropDatabase();
    available = true;
  } catch {
    available = false;
  }
  console.log = (...args) => logs.push(args.join(' '));
});

after(async () => {
  console.log = realLog;
  if (available) await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

const sentTo = () => logs.filter((line) => line.includes('Mail simulé'));
const user = (centerId, email, extra = {}) =>
  User.create({
    name: 'U',
    lastName: 'V',
    email,
    password: 'x'.repeat(20),
    registrationStatus: 'verified',
    centerId,
    ...extra,
  });
const center = (name) =>
  Center.create({
    name,
    OACI: new mongoose.Types.ObjectId().toString().slice(-8),
    type: 'app',
    timeZone: 'Europe/Paris',
  });

test('the three mails reach the right people only', async (t) => {
  if (!available) return t.skip('MongoDB indisponible');
  const a = await center('A');
  const b = await center('B');
  const moved = await user(b._id, 'moved@x.fr');
  const muted = await user(a._id, 'muted@x.fr', { preferences: { emails: { all: false } } });
  await user(a._id, 'a1@x.fr');
  await user(a._id, 'off@x.fr', { isActive: false });
  await user(a._id, 'waiting@x.fr', { registrationStatus: 'pending' });
  const rotation = await Rotation.create({ name: 'R', centerId: a._id });

  assert.deepEqual(await notifyCenterTransferAccepted(moved._id, a._id), { sent: 1 });
  assert.deepEqual(await notifyCenterTransferAccepted(muted._id, b._id), { sent: 0 });

  logs.length = 0;
  assert.deepEqual(
    await notifyRotationChange({
      centerId: a._id,
      rotationId: rotation._id,
      day: '2026-12-01',
      demandsAffected: false,
    }),
    { sent: 1 },
  );
  assert.equal(sentTo().length, 1);
  assert.match(sentTo()[0], /a1@x\.fr/);

  const ticket = { shortId: 'abc123', title: 'T', type: 'assistance', createdAt: new Date() };
  assert.deepEqual(await notifyTicketReceived(ticket, moved), { sent: 1 });
  assert.deepEqual(await notifyTicketReceived(ticket, null), { sent: 0 }, 'no account, no acknowledgement');
});

test('a new ticket gets its number at creation and only an account is acknowledged', async (t) => {
  if (!available) return t.skip('MongoDB indisponible');
  const c = await center('C');
  await user(c._id, 'master@x.fr', { isAdmin: true, adminType: 'master' });
  await user(c._id, 'known@x.fr');
  const data = { type: 'assistance', subject: 'S', message: 'M', centerId: c._id };

  logs.length = 0;
  const known = await createNewTicket({ ...data, email: 'known@x.fr' });
  assert.equal((await Ticket.findById(known._id)).shortId, known._id.toString().slice(-6));
  assert.ok(
    sentTo().some((line) => line.includes('known@x.fr') && line.includes(`CELESTE-${known._id.toString().slice(-6)}`)),
  );

  logs.length = 0;
  await createNewTicket({ ...data, email: 'stranger@x.fr' });
  assert.ok(!sentTo().some((line) => line.includes('stranger@x.fr')));
});

test('every ticket goes to the local admins of its center and to the main admin', async (t) => {
  if (!available) return t.skip('MongoDB indisponible');
  const c = await center('T');
  const bare = await center('B'); // sans administrateur local
  const master =
    (await User.findOne({ isAdmin: true, adminType: 'master' })) ??
    (await user(c._id, 'master2@x.fr', { isAdmin: true, adminType: 'master' }));
  await user(c._id, 'local@x.fr', { isAdmin: true, adminType: 'local' });
  await user(c._id, 'gone@x.fr', { isAdmin: true, adminType: 'local', isActive: false });
  const data = { type: 'assistance', subject: 'S', message: 'M', email: 'someone@x.fr' };
  const mailedTo = (address) => sentTo().some((line) => line.includes(address));

  logs.length = 0;
  const ticket = await createNewTicket({ ...data, centerId: c._id });
  assert.ok(mailedTo('local@x.fr') && mailedTo(master.email));
  assert.ok(!mailedTo('gone@x.fr'));
  assert.equal((await Ticket.findById(ticket._id)).adminType, undefined);

  logs.length = 0;
  await createNewTicket({ ...data, centerId: bare._id });
  assert.ok(mailedTo(master.email));
  assert.ok(!mailedTo('local@x.fr'));

  await assert.rejects(createNewTicket({ ...data, centerId: new mongoose.Types.ObjectId() }), { status: 404 });

  // Un ancien ticket adressé au seul principal reste caché à l'administrateur du centre
  const old = await Ticket.create({
    title: 'privé',
    content: 'C',
    type: 'other',
    senderEmail: 'a@x.fr',
    centerId: c._id,
    adminType: 'master',
  });
  const local = await User.findOne({ email: 'local@x.fr' });
  const seenBy = async (who) => (await getAllTickets(who._id)).map((entry) => String(entry._id));
  assert.deepEqual(await seenBy(local), [String(ticket._id)]);
  const all = await seenBy(master);
  assert.ok(all.includes(String(ticket._id)) && all.includes(String(old._id)));
});

/** Le service d'activation n'attend pas les mails : on attend qu'ils apparaissent dans la console */
const waitForMail = async (pattern) => {
  for (let i = 0; i < 100; i++) {
    const line = sentTo().find((entry) => pattern.test(entry));
    if (line) return line;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  return null;
};

test('removing an announced activation tells the center, as adding it did', async (t) => {
  if (!available) return t.skip('MongoDB indisponible');
  const c = await center('D');
  await user(c._id, 'crew@x.fr');
  const rotation = await Rotation.create({ name: 'Hiver', centerId: c._id, activationDays: [] });
  const day = new Date(Date.now() + 20 * 86400000).toISOString().slice(0, 10);

  logs.length = 0;
  await updateActivationDate('add', rotation._id, day, true);
  assert.match(await waitForMail(/crew@x.fr/), /Nouveau tour de service à partir du/);

  logs.length = 0;
  await updateActivationDate('remove', rotation._id, day);
  assert.equal(sentTo().length, 0, 'a preview mails nobody');
  await updateActivationDate('remove', rotation._id, day, true);
  assert.match(await waitForMail(/crew@x.fr/), /Tour de service retiré à partir du/);
});

test('a mail that does not leave is not reported as sent', async (t) => {
  if (!available) return t.skip('MongoDB indisponible');
  const c = await center('E');
  const person = await user(c._id, 'down@x.fr');
  const ticket = await Ticket.create({
    title: 'T',
    content: 'C',
    type: 'assistance',
    adminType: 'local',
    centerId: c._id,
    senderEmail: 'down@x.fr',
  });
  const error = console.error;
  console.error = () => {};
  Object.assign(process.env, { MAIL_SERVICE: 'ses', SES_HOST: '127.0.0.1', EMAIL_PORT: '1' });
  try {
    await assert.rejects(sendTicketReply(ticket._id, 'answer', { name: 'A', lastName: 'B', email: 'admin@x.fr' }), {
      status: 502,
    });
    const unchanged = await Ticket.findById(ticket._id);
    assert.equal(unchanged.replies.length, 0);
    assert.equal(unchanged.replySent, false);

    await assert.rejects(requestPasswordReset('down@x.fr'), { status: 502 });
    assert.equal((await User.findById(person._id)).resetPasswordToken, undefined, 'the unusable token is removed');

    assert.equal(
      (await notifyTicketReceived({ shortId: 'a', title: 'T', type: 'other', createdAt: new Date() }, person)).sent,
      0,
    );
  } finally {
    delete process.env.MAIL_SERVICE;
    delete process.env.SES_HOST;
    delete process.env.EMAIL_PORT;
    console.error = error;
  }
});
