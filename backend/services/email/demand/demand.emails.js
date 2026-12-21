import fs from 'node:fs';
import path from 'node:path';
import * as emailService from '../email.transport.js';
import { MAIL_ASSETS_DIRECTORY } from '../../../config/paths.js';
import { posterDayOf } from '../../../utils/dates/dayAccess.js';
import { formatDateFr } from '../../../utils/dates/format.js';
import { fullName, shortName } from '../../../utils/names.js';
import { sameId } from '../../../utils/ids.js';
import { getEffectiveShiftTimes } from '../../../utils/shifts/getEffectiveShiftTimes.js';
import { buildMail, demandTypeText, effectiveDemandType, plainText } from '../email.compose.js';

/**
 * Les mails d'une demande. Chacun a son `build…Mail` (pur) et, sauf l'annulation générique (envoyée par
 * demand.changeNotifications.js), son `send…Email`. Le type écrit dans un mail est celui de `effectiveDemandType`.
 */

/**
 * Coordonnées d'un utilisateur pour la fiche « contact » des mails (`{{> contact person=... }}`) : nom, adresse et téléphone s'il
 * est renseigné. null sans adresse (la fiche ne s'affiche pas). `user` doit avoir name, lastName, email et personalData.phoneNumber.
 */
export function contactOf (user) {
  const email = user?.email?.trim();
  if (!email) return null;
  return { name: fullName(user), email, phone: user.personalData?.phoneNumber?.trim() || null };
}

/** Nom de la variation choisie par l'auteur : peuplée, ou à retrouver dans les variations de la vacation ; '' sans variation */
const variationNameOf = ({ shift, selectedVariation } = {}) => {
  if (!selectedVariation) return '';
  if (selectedVariation.name) return selectedVariation.name;
  const id = String(selectedVariation._id ?? selectedVariation);
  return shift?.variations?.find((variation) => String(variation._id ?? variation) === id)?.name ?? '';
};

/**
 * Les données de la carte `{{> demand }}` : la vacation de l'auteur avec ses horaires réels.
 * `posterShift.shift` (et ses variations) et `posterShift.teamId` doivent être peuplés.
 */
const demandCard = (demand, type) => {
  const { posterShift } = demand;
  const times = getEffectiveShiftTimes(posterShift?.shift, posterShift?.selectedVariation) || posterShift?.shift?.default;
  return {
    demandDate: formatDateFr(posterDayOf(demand)),
    demandType: type,
    typeText: demandTypeText(type),
    shift: (posterShift?.shift?.name ?? 'Vacation') + variationNameOf(posterShift),
    startTime: times?.startTime,
    endTime: times?.endTime,
    teamName: posterShift?.teamId?.name,
    points: demand.points,
  };
};

/** « 06:30 - 14:30 » entre parenthèses, ou rien sans horaires */
const hoursText = ({ startTime, endTime }) => (startTime ? ` (${startTime} - ${endTime})` : '');

/**
 * La permutation proposée à une personne : la vacation qu'elle donnerait (ses horaires réels) et les points de cette option.
 * L'option se retrouve comme dans `categorize` : par identifiant, ou par nom de vacation.
 */
const exchangeOf = ({ heldShift }, { acceptedSwitches }) => {
  const offer = acceptedSwitches.find(({ shift }) => sameId(shift, heldShift.shift) || shift.name === heldShift.shift.name);
  return {
    shift: heldShift.shift.name + variationNameOf(heldShift),
    startTime: heldShift.startTime,
    endTime: heldShift.endTime,
    points: offer.points ?? 0,
  };
};

const pointsText = (points) => `${points} point${points > 1 ? 's' : ''}`;

/**
 * Nouvelle demande, pour une personne du pool. Le mail ne dit que ce qu'elle peut faire, permuter ou remplacer (jamais les
 * deux) : le type, les points et l'échange sont les siens.
 * @param {Object} user - { email, name, canSwitch, canReplace } et, si elle peut permuter, `heldShift` : sa vacation du jour
 *   telle que dans la map du planning ({ shift, selectedVariation, startTime, endTime })
 * @param {Object} demand - posterId, posterShift.shift, posterShift.teamId et acceptedSwitches.shift peuplés
 */
export function buildAvailableDemandMail (user, demand) {
  const posterName = shortName(demand.posterId) || 'Un collègue';
  const card = demandCard(demand, user.canSwitch ? 'switch' : 'substitution');
  const exchange = user.canSwitch ? exchangeOf(user, demand) : null;
  const offerText = exchange
    ? `Vous pouvez l’accepter en permutant : votre vacation ${exchange.shift}${hoursText(exchange)} contre ${card.shift}, pour ${pointsText(exchange.points)}.`
    : `Vous pouvez l’accepter en remplaçant l’auteur, pour ${pointsText(card.points)}.`;
  return buildMail({
    to: user.email,
    subject: `Nouvelle demande - ${card.typeText}`,
    template: 'availableDemand',
    data: {
      ...card,
      userName: user.name,
      posterName,
      posterContact: contactOf(demand.posterId),
      comment: demand.comment,
      exchange,
    },
    text: plainText(
      user.name,
      `${posterName} a publié une nouvelle demande (${card.typeText.toLowerCase()}) pour le ${card.demandDate} : ${card.shift}${hoursText(card)}.`,
      offerText,
      'Connectez-vous à Céleste pour en voir le détail.',
    ),
  });
}

/** Prévient les personnes du pool qu'une demande est publiée ; celles sans adresse sont ignorées */
export async function sendAvailableDemandEmail (userPool, demand) {
  const mails = userPool.filter((user) => user.email?.trim()).map((user) => buildAvailableDemandMail(user, demand));
  return emailService.sendMassEmail(mails);
}

/**
 * Demande acceptée, pour son auteur.
 * @param {Object} demand - posterId, accepterId, posterShift.shift peuplés ; accepterShift.shift et .teamId pour une permutation
 */
export function buildAcceptedDemandMail (demand) {
  const accepterName = shortName(demand.accepterId) || 'Un collègue';
  const type = effectiveDemandType(demand);
  const isSwitch = type === 'switch';
  const date = formatDateFr(posterDayOf(demand));
  const accepterShift = isSwitch ? demand.accepterShift.shift.name : null;
  const accepterTeam = isSwitch ? demand.accepterShift.teamId?.name : null;
  const declaration = `N'oubliez pas de déclarer ${isSwitch ? 'cette permutation' : 'ce remplacement'} sur OLAFATCO.`;

  return buildMail({
    to: demand.posterId.email,
    subject: `Votre demande a été acceptée par ${accepterName}`,
    template: 'acceptedDemand',
    data: {
      userName: demand.posterId.name,
      accepterName,
      posterShift: demand.posterShift.shift.name,
      posterShiftDate: date,
      typeText: demandTypeText(type),
      isSwitch,
      accepterShift,
      accepterTeam,
      accepterContact: contactOf(demand.accepterId),
    },
    text: plainText(
      demand.posterId.name,
      `Bonne nouvelle, ${accepterName} a accepté votre demande du ${date} (${demandTypeText(type).toLowerCase()}).`,
      isSwitch && `Vous travaillerez donc en ${accepterShift} ce jour-là${accepterTeam ? ` dans l'équipe ${accepterTeam}` : ''}.`,
      declaration,
    ),
  });
}

export const sendAcceptedDemandEmail = async (demand) => emailService.sendEmail(buildAcceptedDemandMail(demand));

/**
 * Désistement (volontaire, ou accepteur retiré par un changement de planning), pour l'auteur.
 * @param {Object} demand - demande rouverte, posterId peuplé
 * @param {Object} accepter - la personne qui n'est plus engagée
 */
export function buildWithdrawalMail (demand, accepter) {
  const accepterName = shortName(accepter) || 'Un collègue';
  const date = formatDateFr(posterDayOf(demand));
  return buildMail({
    to: demand.posterId.email,
    subject: `${accepterName} s'est désisté(e) de votre demande`,
    template: 'withdrawal',
    data: { userName: demand.posterId.name, accepterName, posterShiftDate: date, accepterContact: contactOf(accepter) },
    text: plainText(
      demand.posterId.name,
      `${accepterName} s'est désisté(e) de votre demande du ${date} et n'est plus engagé(e) avec vous.`,
      'Votre demande est à nouveau visible par vos collègues.',
    ),
  });
}

export const sendWithdrawalEmail = async (demand, accepter) => emailService.sendEmail(buildWithdrawalMail(demand, accepter));

/**
 * L'auteur a annulé lui-même une demande acceptée, pour l'accepteur.
 * @param {Object} demand - demande annulée, posterId et accepterId peuplés
 */
export function buildCancelledDemandMail (demand) {
  const accepter = demand.accepterId;
  const posterName = shortName(demand.posterId) || 'Un collègue';
  const typeText = demandTypeText(effectiveDemandType(demand));
  const date = formatDateFr(posterDayOf(demand));
  return buildMail({
    to: accepter.email,
    subject: `${posterName} a annulé sa demande`,
    template: 'cancelledDemand',
    data: {
      userName: accepter.name,
      posterName,
      typeText,
      posterShiftDate: date,
      creationDate: formatDateFr(demand.createdAt, { short: true }),
      posterContact: contactOf(demand.posterId),
    },
    text: plainText(
      accepter.name,
      `${posterName} a annulé sa demande du ${date} (${typeText.toLowerCase()}), que vous aviez acceptée.`,
      "Vous n'êtes plus engagé(e) et aucun point lié à cette demande ne sera transféré.",
    ),
  });
}

export const sendCancelledDemandEmail = async (demand) => emailService.sendEmail(buildCancelledDemandMail(demand));

/**
 * Annulation générique (changement de planning, annulation par un administrateur, cascade), pour l'auteur ou l'accepteur,
 * chacun avec l'autre comme interlocuteur. Elle ne dit pas la cause.
 * @param {Object} demand - demande annulée, posterId et accepterId (s'il y en a un) peuplés
 * @param {'poster'|'accepter'} role - le destinataire, qui doit exister sur la demande
 */
export function buildSystemCancelMail (demand, role) {
  const isPoster = role === 'poster';
  const recipient = isPoster ? demand.posterId : demand.accepterId;
  const counterpart = isPoster ? demand.accepterId : demand.posterId;
  const counterpartName = shortName(counterpart);
  const type = effectiveDemandType(demand);
  const date = formatDateFr(posterDayOf(demand));
  const typeLower = demandTypeText(type).toLowerCase();

  const paragraphs = isPoster
    ? [
        `Votre demande du ${date} (${typeLower}) a été annulée.`,
        counterpartName && `${counterpartName} n'est plus engagé(e) avec vous. Si vous aviez déjà fait la déclaration sur OLAFATCO, pensez à la mettre à jour.`,
      ]
    : [
        `La demande de ${counterpartName ?? 'votre collègue'} du ${date} (${typeLower}), que vous aviez acceptée, a été annulée.`,
        "Vous n'êtes plus engagé(e) et aucun point lié à cette demande ne sera transféré.",
      ];

  return buildMail({
    to: recipient.email,
    subject: isPoster ? 'Votre demande a été annulée' : 'Une demande que vous aviez acceptée a été annulée',
    template: 'systemCancel',
    data: {
      userName: recipient.name,
      role,
      typeText: demandTypeText(type),
      posterShiftDate: date,
      counterpartName,
      counterpartContact: contactOf(counterpart),
    },
    text: plainText(recipient.name, ...paragraphs),
  });
}

/**
 * Rappel de la veille, pour l'accepteur.
 * @param {Object} demand - demande acceptée, posterId, accepterId, posterShift.shift (+ variations), posterShift.selectedVariation,
 *   posterShift.teamId et accepterShift.shift peuplés
 */
export function buildReplacementReminderMail (demand) {
  const accepter = demand.accepterId;
  const posterName = shortName(demand.posterId) || 'un collègue';
  const type = effectiveDemandType(demand);
  const exchangedShift = demand.accepterShift?.shift?.name ?? null;
  const typeLower = demandTypeText(type).toLowerCase();
  const withArticle = type === 'switch' ? `une ${typeLower}` : `un ${typeLower}`;
  const card = demandCard(demand, type);

  return buildMail({
    to: accepter.email,
    subject: `Rappel : ${typeLower} demain`,
    template: 'replacementReminder',
    data: {
      ...card,
      userName: accepter.name,
      posterName,
      reminderTitle: `Rappel : ${typeLower} demain`,
      withArticle,
      exchangedShift,
      posterContact: contactOf(demand.posterId),
    },
    text: plainText(
      accepter.name,
      `Rappel : demain (${card.demandDate}), vous êtes engagé(e) pour ${withArticle} avec ${posterName} : ${card.shift}${hoursText(card)}.`,
      exchangedShift && `En échange, ${posterName} effectue votre vacation habituelle (${exchangedShift}).`,
      "Un empêchement ? Retirez-vous de la demande depuis l'application dès que possible.",
    ),
  });
}

export const sendReplacementReminderEmail = async (demand) => emailService.sendEmail(buildReplacementReminderMail(demand));

/** Logo DGAC / DSNA du mail à l'administration : à déposer dans `assets/mail/` (fichier fourni par le propriétaire, non tracé ici) ; sans lui, pas d'image */
const ORGANIZATION_LOGO = 'dgac-dsna.png';
const hasOrganizationLogo = () => fs.existsSync(path.join(MAIL_ASSETS_DIRECTORY, ORGANIZATION_LOGO));

/**
 * La demande d'un agent à l'administration du centre (adresses de la règle « Mailing administration »), pour qu'elle soit prise
 * en compte formellement si elle respecte les règles de travail.
 * @param {string[]} emails - adresses de l'administration
 * @param {Object} demand - posterId, accepterId, posterShift.shift (+ variations), posterShift.selectedVariation,
 *   posterShift.teamId, accepterShift.shift et centerId peuplés
 */
export function buildAdministrationRequestMail (emails, demand) {
  const posterName = fullName(demand.posterId) || 'Un agent';
  const accepterName = fullName(demand.accepterId) || null;
  const card = demandCard(demand, effectiveDemandType(demand));
  const typeLower = card.typeText.toLowerCase();

  return buildMail({
    to: emails,
    subject: `Demande à prendre en compte (${typeLower}) - ${posterName}`,
    template: 'administrationRequest',
    data: {
      ...card,
      centerName: demand.centerId?.name,
      centerOACI: demand.centerId?.OACI,
      typeLower,
      organizationLogo: hasOrganizationLogo() ? ORGANIZATION_LOGO : null,
      external: true, // l'administration (ressources humaines) n'utilise pas Céleste : ni lien, ni mention des réglages du compte
      posterName,
      posterContact: contactOf(demand.posterId),
      accepterName,
      accepterContact: contactOf(demand.accepterId),
      accepterShift: demand.accepterShift?.shift?.name,
      comment: demand.comment,
    },
    text: plainText(
      null,
      `${posterName} souhaite faire prendre en compte une demande (${typeLower}) pour le ${card.demandDate} (${card.shift}${card.startTime ? `, ${card.startTime} - ${card.endTime}` : ''})${accepterName ? `, avec ${accepterName}` : ''}.`,
      "Nous vous prions de bien vouloir prendre cette demande en compte formellement, sous réserve qu'elle soit conforme aux règles de travail.",
    ),
  });
}

export const sendAdministrationRequestEmail = async (emails, demand) =>
  emailService.sendEmail(buildAdministrationRequestMail(emails, demand));
