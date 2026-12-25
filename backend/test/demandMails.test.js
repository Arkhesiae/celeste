// Les mails d'une demande et d'une annonce, fabriqués à partir de données (fonctions pures, sans base ni envoi) : destinataire,
// type annoncé (remplacement ou permutation), nom abrégé du collègue, version texte.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildAcceptedDemandMail,
  buildAdministrationRequestMail,
  buildAvailableDemandMail,
  buildCancelledDemandMail,
  buildReplacementReminderMail,
  buildSystemCancelMail,
  buildWithdrawalMail,
} from '../services/email/demand/demand.emails.js';
import { buildAnnouncementMails } from '../services/email/email.announcement.js';
import { effectiveDemandType, plainText, wantsMail } from '../services/email/email.compose.js';

const alex = { _id: 'a', name: 'Alex', lastName: 'Martin', email: 'alex@example.com' };
const camille = { _id: 'c', name: 'Camille', lastName: 'Dupont', email: 'camille@example.com' };
const matin = {
  name: 'Matin',
  default: { startTime: '06:30', endTime: '14:30' },
  variations: [{ _id: 'v1', name: ' A' }],
};

const demand = (extra = {}) => ({
  type: 'hybrid',
  points: 12,
  comment: '',
  createdAt: new Date('2026-11-20T10:00:00Z'),
  centerId: { name: 'Paris CRNA' },
  posterId: alex,
  accepterId: camille,
  accepterShift: null,
  posterShift: { day: '2026-11-26', shift: matin, teamId: { name: 'B' }, selectedVariation: null },
  acceptedSwitches: [],
  ...extra,
});
const swapped = () => demand({ accepterShift: { shift: { name: 'Soir' }, teamId: { name: 'C' } } });

/** Le mail sans le slogan de l'en-tête (« Votre site de remplacement »), commun à tous */
const body = ({ text, html }) => text + html.replace('Votre site de remplacement', '');

/** Rien d'absent ne doit se lire dans un mail */
const assertClean = ({ subject, text, html }) => {
  for (const part of [subject, text, html]) assert.doesNotMatch(part, /undefined|null\b|\[object|\{\{|Hybride/);
};

test('the type of a mail is what was accepted, the published one while nobody holds the demand', () => {
  assert.equal(effectiveDemandType(demand()), 'substitution');
  assert.equal(effectiveDemandType(swapped()), 'switch');
  assert.equal(effectiveDemandType(demand({ accepterId: undefined })), 'hybrid');
});

test('an accepted demand says what to declare', async () => {
  const replacement = await buildAcceptedDemandMail(demand());
  assert.equal(replacement.to, 'alex@example.com');
  assert.match(replacement.text, /déclarer ce remplacement/);
  assert.doesNotMatch(replacement.text, /Vous travaillerez/);
  const swap = await buildAcceptedDemandMail(swapped());
  assert.match(swap.text, /déclarer cette permutation/);
  assert.match(swap.text, /Vous travaillerez donc en Soir ce jour-là dans l'équipe C/);
  assert.match(swap.html, /cette permutation/);
  [replacement, swap].forEach(assertClean);
});

test('a demand cancelled by its author names the kind and abbreviates the colleague', async () => {
  for (const [source, kind] of [
    [demand(), /remplacement/i],
    [swapped(), /permutation/i],
  ]) {
    const mail = await buildCancelledDemandMail(source);
    assert.equal(mail.to, 'camille@example.com');
    assert.match(mail.subject, /^Alex M\. a annulé sa demande$/);
    assert.match(mail.text, kind);
    assert.match(mail.html, kind);
    assert.doesNotMatch(mail.text, /Martin/);
    assert.doesNotMatch(mail.html, /<strong>Alex Martin/);
    assertClean(mail);
  }
  assert.doesNotMatch(body(await buildCancelledDemandMail(swapped())), /remplacement/i);
});

test('a generic cancellation speaks to each person, and a swap is never called a replacement', async () => {
  const poster = await buildSystemCancelMail(swapped(), 'poster');
  const accepter = await buildSystemCancelMail(swapped(), 'accepter');
  assert.deepEqual([poster.to, accepter.to], ['alex@example.com', 'camille@example.com']);
  assert.match(poster.text, /Camille D\. n'est plus engagé/);
  assert.match(accepter.text, /La demande de Alex M\./);
  for (const mail of [poster, accepter]) assert.doesNotMatch(body(mail), /rempla/i);
  [poster, accepter].forEach(assertClean);

  const open = await buildSystemCancelMail(demand({ accepterId: null, type: 'substitution' }), 'poster');
  assert.doesNotMatch(open.text, /plus engagé/);
  assertClean(open);
});

test('withdrawal, reminder, available demand and administration request', async () => {
  const withdrawal = await buildWithdrawalMail(demand({ accepterId: undefined, type: 'substitution' }), camille);
  assert.equal(withdrawal.to, 'alex@example.com');
  assert.match(withdrawal.subject, /^Camille D\./);
  assertClean(withdrawal);

  const varied = demand({ posterShift: { ...demand().posterShift, selectedVariation: 'v1' } });
  const reminder = await buildReplacementReminderMail(varied);
  assert.equal(reminder.subject, 'Rappel : remplacement demain');
  assert.match(reminder.text, /pour un remplacement avec Alex M\. : Matin A \(06:30 - 14:30\)/);
  assert.equal((await buildReplacementReminderMail(swapped())).subject, 'Rappel : permutation demain');
  assertClean(reminder);

  const open = await buildAvailableDemandMail(
    { email: 'x@example.com', name: 'X', canReplace: true },
    demand({ type: 'substitution', accepterId: null }),
  );
  assert.match(open.text, /\(remplacement\)/);
  assertClean(open);

  const admin = await buildAdministrationRequestMail(['admin@example.com'], swapped());
  assert.deepEqual(admin.to, ['admin@example.com']);
  assert.equal(admin.subject, 'Demande à prendre en compte (permutation) - Alex Martin');
  assertClean(admin);
});

test('a new hybrid demand tells each person only what they can do', async () => {
  const open = demand({
    accepterId: null,
    acceptedSwitches: [
      { points: 4, shift: { _id: 's1', name: 'Soir', default: { startTime: '14:00', endTime: '22:00' } } },
      { points: 7, shift: { _id: 's2', name: 'Nuit', default: { startTime: '22:00', endTime: '06:00' } } },
    ],
  });
  const user = { email: 'x@example.com', name: 'X' };

  const replace = await buildAvailableDemandMail({ ...user, canSwitch: false, canReplace: true }, open);
  assert.equal(replace.subject, 'Nouvelle demande - Remplacement');
  assert.match(replace.text, /en remplaçant l’auteur, pour 12 points/);
  assert.match(replace.html, /en remplaçant l'utilisateur/);
  assert.doesNotMatch(body(replace), /Soir|Nuit|permut/i);

  const heldShift = {
    shift: { _id: 's1', name: 'Soir', variations: [{ _id: 'v2', name: ' B' }] },
    selectedVariation: 'v2',
    startTime: '15:00',
    endTime: '23:00',
  };
  const swap = await buildAvailableDemandMail({ ...user, canSwitch: true, canReplace: false, heldShift }, open);
  assert.equal(swap.subject, 'Nouvelle demande - Permutation');
  assert.match(swap.text, /votre vacation Soir B \(15:00 - 23:00\) contre Matin, pour 4 points/);
  assert.match(swap.html, /points pour vous/);
  assert.match(swap.html, />\s*4\s*</);
  assert.doesNotMatch(swap.html, />\s*12\s*</);
  assert.doesNotMatch(swap.text, /12 points/);
  assert.doesNotMatch(body(swap), /Nuit|rempla/i);
  [replace, swap].forEach(assertClean);
});

test('an announcement greets each person and says when and by whom', async () => {
  const mails = await buildAnnouncementMails([{ email: 'a@example.com', name: 'Alex' }, { email: 'b@example.com' }], {
    title: 'Info',
    message: 'Texte',
    isGlobal: false,
    centerName: 'Paris CRNA',
    announcementDate: 'mardi 24 novembre 2026',
    announcementAuthor: 'Jean Responsable',
  });
  assert.deepEqual(
    mails.map((mail) => mail.to),
    ['a@example.com', 'b@example.com'],
  );
  assert.match(mails[0].html, /Bonjour Alex,/);
  assert.match(mails[1].html, /Bonjour,/);
  for (const mail of mails) {
    assert.match(mail.html, /Publié le mardi 24 novembre 2026 par Jean Responsable/);
    assert.match(mail.text, /Publié le mardi 24 novembre 2026 par Jean Responsable/);
  }
});

test('the shared rules: signature and mail preferences', () => {
  assert.equal(
    plainText('Alex', 'Un', false, 'Deux'),
    "Bonjour Alex,\n\nUn\n\nDeux\n\nCordialement,\nL'équipe Céleste",
  );
  assert.equal(wantsMail({ email: 'a@x.fr' }, 'points'), true);
  assert.equal(wantsMail({ email: ' ' }), false);
  assert.equal(wantsMail({ email: 'a@x.fr', preferences: { emails: { all: false } } }), false);
  assert.equal(
    wantsMail({ email: 'a@x.fr', preferences: { emails: { categories: { switch: false } } } }, 'switch'),
    false,
  );
  assert.equal(
    wantsMail({ email: 'a@x.fr', preferences: { emails: { categories: { switch: false } } } }, 'replacement'),
    true,
  );
});
