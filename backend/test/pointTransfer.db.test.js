/**
 * Transferts de points : le job des transferts différés et le transfert immédiat prévenent par email les bonnes personnes
 * (exécuté pour une demande : les deux ; manuel : le receveur ; annulé : les deux), et aucun point ne se crée ni ne se perd, même
 * quand des transferts se croisent, partent au même moment ou échouent en route.
 *
 *   node --test backend/test/pointTransfer.db.test.js
 *
 * Nécessite un MongoDB local en replica set (TEST_POINTS_MONGO_URI, par défaut mongodb://127.0.0.1:27017/celeste_test_points), supprimé à la fin.
 * Sans MongoDB joignable, les tests sont ignorés. Les mails partent par le transporteur console, dont on lit les traces.
 */
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import bcrypt from 'bcrypt';
import mongoose from 'mongoose';
import User from '../models/User.js';
import PointTransfer from '../models/PointTransfer.js';
import { processPendingTransactions } from '../services/transaction/transaction.scheduled.js';
import { transferPoints } from '../services/user/user.points.js';
import * as userController from '../controllers/user.controller.js';

const URI = process.env.TEST_POINTS_MONGO_URI || 'mongodb://127.0.0.1:27017/celeste_test_points';
let available = false;

before(async () => {
  if (!/test/i.test(new URL(URI).pathname))
    throw new Error(`TEST_POINTS_MONGO_URI doit viser une base de test : ${URI}`);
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

const makeUser = async (name, points) =>
  User.create({
    name,
    lastName: 'Test',
    email: `${name.toLowerCase()}-${new mongoose.Types.ObjectId()}@x.fr`,
    password: await bcrypt.hash('x', 4),
    registrationStatus: 'verified',
    centerId: new mongoose.Types.ObjectId(),
    points,
  });

/** Exécute `action` et rend les adresses auxquelles un mail est parti (traces « Email envoyé à » du transporteur console) */
const mailedDuring = async (action) => {
  const recipients = [];
  const original = console.log;
  console.log = (...args) => {
    if (args[0] === '📧 Email envoyé à:') recipients.push(args[1]);
  };
  try {
    await action();
  } finally {
    console.log = original;
  }
  return recipients;
};

const yesterday = () => new Date(Date.now() - 36 * 3600 * 1000);

test('transfert différé manuel exécuté : les points bougent, le receveur est prévenu', async (t) => {
  if (!available) return t.skip('MongoDB indisponible');
  const sender = await makeUser('Alex', 20);
  const receiver = await makeUser('Camille', 0);
  await PointTransfer.create({
    sender: sender._id,
    receiver: receiver._id,
    amount: 5,
    type: 'transfer',
    status: 'pending',
    effectiveDate: yesterday(),
  });

  const mailed = await mailedDuring(() => processPendingTransactions());

  assert.deepEqual(mailed, [receiver.email]);
  assert.equal((await User.findById(sender._id)).points, 15);
  assert.equal((await User.findById(receiver._id)).points, 5);
});

test("transfert différé lié à une demande qui n'est plus acceptée : annulé, les deux sont prévenus", async (t) => {
  if (!available) return t.skip('MongoDB indisponible');
  const sender = await makeUser('Alex2', 20);
  const receiver = await makeUser('Camille2', 0);
  const transfer = await PointTransfer.create({
    sender: sender._id,
    receiver: receiver._id,
    amount: 5,
    type: 'replacement',
    request: new mongoose.Types.ObjectId(),
    status: 'pending',
    effectiveDate: yesterday(),
  });

  const mailed = await mailedDuring(() => processPendingTransactions());

  assert.deepEqual(mailed.sort(), [receiver.email, sender.email].sort());
  assert.equal((await PointTransfer.findById(transfer._id)).status, 'cancelled');
  assert.equal((await User.findById(sender._id)).points, 20);
});

test("transfert différé dont l'expéditeur n'a plus le solde : annulé, les deux sont prévenus", async (t) => {
  if (!available) return t.skip('MongoDB indisponible');
  const sender = await makeUser('Alex3', -39);
  const receiver = await makeUser('Camille3', 0);
  const transfer = await PointTransfer.create({
    sender: sender._id,
    receiver: receiver._id,
    amount: 5,
    type: 'transfer',
    status: 'pending',
    effectiveDate: yesterday(),
  });

  const mailed = await mailedDuring(() => processPendingTransactions());

  assert.deepEqual(mailed.sort(), [receiver.email, sender.email].sort());
  assert.equal((await PointTransfer.findById(transfer._id)).status, 'cancelled');
});

test('transfert immédiat : seul le receveur est prévenu', async (t) => {
  if (!available) return t.skip('MongoDB indisponible');
  const sender = await makeUser('Alex4', 20);
  const receiver = await makeUser('Camille4', 0);

  const mailed = await mailedDuring(async () => {
    await transferPoints({
      fromUserId: sender._id.toString(),
      toUserId: receiver._id.toString(),
      amount: 4,
      description: 'Merci',
    });
    await new Promise((resolve) => setTimeout(resolve, 300)); // l'envoi n'est pas attendu par le service
  });

  assert.deepEqual(mailed, [receiver.email]);
  assert.equal((await User.findById(receiver._id)).points, 4);
});

test('un virement saisi est toujours immédiat et de type « transfer » : date programmée refusée, type du client ignoré', async (t) => {
  if (!available) return t.skip('MongoDB indisponible');
  const sender = await makeUser('Alex5', 20);
  const receiver = await makeUser('Camille5', 0);
  const post = async (body) => {
    let error = null;
    let sent = null;
    await userController.transferPoints(
      { body: { toUserId: receiver._id.toString(), amount: 4, ...body }, user: { userId: sender._id.toString() } },
      {
        json: (value) => {
          sent = value;
        },
      },
      (value) => {
        error = value;
      },
    );
    await new Promise((resolve) => setTimeout(resolve, 300)); // l'envoi du mail n'est pas attendu
    return { error, sent };
  };

  const deferred = await post({ scheduledDate: '2099-01-01' });
  assert.equal(deferred.error?.status, 400);
  assert.equal(await PointTransfer.countDocuments({ sender: sender._id }), 0, 'rien n’est écrit');
  assert.equal((await User.findById(sender._id)).points, 20);

  const done = await post({ type: 'replacement', scheduledDate: null }); // ce qu'envoie une ancienne version du site
  assert.equal(done.error, null, done.error?.message);
  const transfer = await PointTransfer.findOne({ sender: sender._id });
  assert.deepEqual([transfer.type, transfer.status], ['transfer', 'completed']);
  assert.equal((await User.findById(receiver._id)).points, 4);
});

const balancesOf = async (...users) => Promise.all(users.map(async (user) => (await User.findById(user._id)).points));
const dueTransfer = (sender, receiver, amount) =>
  PointTransfer.create({
    sender: sender._id,
    receiver: receiver._id,
    amount,
    type: 'transfer',
    status: 'pending',
    effectiveDate: yesterday(),
  });
const send = (sender, receiver, amount) =>
  transferPoints({ fromUserId: String(sender._id), toUserId: String(receiver._id), amount });
const quietly = async (action) => {
  const [log, error] = [console.log, console.error];
  console.log = () => {};
  console.error = () => {};
  try {
    return await action();
  } finally {
    console.log = log;
    console.error = error;
  }
};

test('a user who sends in one due transfer and receives in another keeps an exact balance', async (t) => {
  if (!available) return t.skip('MongoDB indisponible');
  const [a, b, c] = [await makeUser('ChainA', 100), await makeUser('ChainB', 100), await makeUser('ChainC', 100)];
  await dueTransfer(a, b, 10);
  await dueTransfer(c, a, 3);
  await quietly(() => processPendingTransactions());
  assert.deepEqual(await balancesOf(a, b, c), [93, 110, 97]);
});

test('two transfers sent at the same moment are both debited', async (t) => {
  if (!available) return t.skip('MongoDB indisponible');
  const [a, b, c] = [await makeUser('SameA', 100), await makeUser('SameB', 100), await makeUser('SameC', 100)];
  await quietly(() => Promise.all([send(a, b, 10), send(a, c, 10)]));
  assert.deepEqual(await balancesOf(a, b, c), [80, 110, 110]);
});

test('transfers sent at the same moment cannot take a balance below the minimum together', async (t) => {
  if (!available) return t.skip('MongoDB indisponible');
  const [a, b, c] = [await makeUser('LimitA', -30), await makeUser('LimitB', 0), await makeUser('LimitC', 0)];
  const results = await quietly(() => Promise.allSettled([send(a, b, 10), send(a, c, 10)]));
  assert.deepEqual(results.map((result) => result.status).sort(), ['fulfilled', 'rejected']);
  const refusal = results.find((result) => result.status === 'rejected').reason;
  assert.deepEqual([refusal.status, refusal.message], [400, 'Solde insuffisant']);
  const [sender, first, second] = await balancesOf(a, b, c);
  assert.deepEqual([sender, first + second], [-40, 10]);
  assert.equal(await PointTransfer.countDocuments({ sender: a._id }), 1, 'the refused transfer is not recorded');
});

test('two runs of the job at the same time execute or cancel a transfer once, and mail it once', async (t) => {
  if (!available) return t.skip('MongoDB indisponible');
  const twoRuns = () => mailedDuring(() => Promise.all([processPendingTransactions(), processPendingTransactions()]));

  const [a, b] = [await makeUser('TwiceA', 100), await makeUser('TwiceB', 0)];
  const transfer = await dueTransfer(a, b, 10);
  assert.deepEqual(await twoRuns(), [b.email], 'one execution mail');
  assert.deepEqual(await balancesOf(a, b), [90, 10]);
  assert.equal((await PointTransfer.findById(transfer._id)).status, 'completed');

  // Refusé faute de solde : un seul passage l'annule et prévient les deux
  const [poor, other] = [await makeUser('TwicePoor', -39), await makeUser('TwiceOther', 0)];
  const refused = await dueTransfer(poor, other, 5);
  assert.deepEqual((await twoRuns()).sort(), [poor.email, other.email].sort(), 'one cancellation mail each');
  assert.equal((await PointTransfer.findById(refused._id)).status, 'cancelled');
});

test('a due transfer to an account that no longer exists is cancelled and moves nothing', async (t) => {
  if (!available) return t.skip('MongoDB indisponible');
  const [a, b] = [await makeUser('GoneA', 100), await makeUser('GoneB', 0)];
  const transfer = await dueTransfer(a, b, 10);
  await User.deleteOne({ _id: b._id });
  await quietly(() => processPendingTransactions());
  assert.equal((await User.findById(a._id)).points, 100);
  assert.equal((await PointTransfer.findById(transfer._id)).status, 'cancelled');
});

test('a transfer that fails half-way moves nothing; a due one stays pending and runs at the next pass', async (t) => {
  if (!available) return t.skip('MongoDB indisponible');
  const [a, b] = [await makeUser('FailA', 100), await makeUser('Refused', 0)];
  const transfer = await dueTransfer(a, b, 10);
  // La base refuse d'écrire le receveur : l'échec arrive après le débit de l'expéditeur
  const validate = (validator) =>
    mongoose.connection.db.command({ collMod: User.collection.collectionName, validator });
  await validate({ name: { $ne: 'Refused' } });
  let mailed;
  try {
    mailed = await mailedDuring(async () => {
      const error = console.error;
      console.error = () => {};
      try {
        await processPendingTransactions();
        await assert.rejects(send(a, b, 5));
      } finally {
        console.error = error;
      }
    });
  } finally {
    await validate({});
  }
  assert.deepEqual(await balancesOf(a, b), [100, 0]);
  assert.equal((await PointTransfer.findById(transfer._id)).status, 'pending');
  assert.equal(
    await PointTransfer.countDocuments({ sender: a._id }),
    1,
    'the failed transfer of the user is not recorded',
  );
  assert.deepEqual(mailed, [], 'nothing happened, nobody is told');

  await quietly(() => processPendingTransactions());
  assert.deepEqual(await balancesOf(a, b), [90, 10]);
});
