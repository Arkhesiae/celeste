import PointTransfer from '../../models/PointTransfer.js';
import Demand from '../../models/Demand.js';
import * as emailService from './email.transport.js';
import { posterDayOf } from '../../utils/dates/dayAccess.js';
import { formatDateFr } from '../../utils/dates/format.js';
import { shortName } from '../../utils/names.js';
import { MIN_POINTS_BALANCE } from '../../config/points.js';
import { isActiveAccount } from '../../utils/accounts.js';
import { buildMail, demandTypeText, effectiveDemandType, neverThrow, plainText, wantsMail } from './email.compose.js';

/**
 * Mails d'un transfert de points (`PointTransfer`), après coup :
 *  - transfert exécuté pour une demande acceptée : l'auteur (débit) et l'accepteur (crédit) reçoivent `pointsTransferDemand` ;
 *  - transfert manuel d'un utilisateur : seul le receveur est prévenu (`pointsTransferManual`), l'expéditeur l'a fait lui-même ;
 *  - transfert différé annulé (`pointsTransferCancelled`, avec sa raison) : les deux le sont, car rien n'a eu lieu.
 * Un utilisateur sans adresse, désactivé ou ayant coupé les mails (`preferences.emails.all`, ou la catégorie `points` si elle est
 * définie à false) n'en reçoit pas. À appeler APRÈS le commit ; ne lève jamais : une panne d'envoi ne doit pas faire échouer
 * l'opération sur les points.
 *
 * Raisons d'annulation (`reason`) : `demandNoLongerAccepted`, `insufficientBalance`,
 * ou autre chose pour une erreur technique (voir le modèle `pointsTransferCancelled`).
 *
 * La demande annulée par l'utilisateur (`demand.pendingTransactions.js`) n'envoie pas de mail de points : les mails de la demande
 * (`systemCancel`, `cancelledDemand`, `withdrawal`) préviennent déjà les deux personnes.
 */

const USER_FIELDS = 'name lastName email isActive preferences points';

const wantsPointsMail = (user) => wantsMail(user, 'points') && isActiveAccount(user);

const REASON_TEXT = {
  demandNoLongerAccepted: "la demande à l'origine du transfert n'est plus acceptée",
  insufficientBalance: `le solde de l'expéditeur ne permettait pas le transfert (minimum autorisé : ${MIN_POINTS_BALANCE} points)`,
};

/**
 * Fabrique les mails d'un transfert (fonction pure : pas d'accès à la base ni à l'envoi).
 * @param {Object} transaction - `PointTransfer` avec `sender` et `receiver` peuplés (name, lastName, email, isActive, preferences, points)
 * @param {Object} options
 * @param {'completed'|'cancelled'} options.event
 * @param {string} [options.reason] - raison de l'annulation
 * @param {Object} [options.demand] - demande liée au transfert (`type`, `posterShift.shift.name`, jour), pour le mail « demande »
 * @returns {Array<{ to: string, from: string, subject: string, html: string, text: string }>}
 */
export function buildPointTransferMails(transaction, { event, reason, demand } = {}) {
  const { sender, receiver, amount } = transaction;
  const linkedToDemand = Boolean(transaction.request);
  const roles = event === 'cancelled' || linkedToDemand ? ['receiver', 'sender'] : ['receiver'];
  const date = formatDateFr(transaction.effectiveDate);

  const mails = [];
  for (const role of roles) {
    const user = role === 'receiver' ? receiver : sender;
    if (!wantsPointsMail(user)) continue;
    const counterpart = role === 'receiver' ? sender : receiver;
    const counterpartName = shortName(counterpart) ?? 'Un collègue';
    const common = { userName: user.name, role, amount, counterpartName, date };
    const signed = `${role === 'receiver' ? '+' : '−'}${amount}`;

    let template;
    let data;
    let subject;
    let paragraphs;
    if (event === 'cancelled') {
      template = 'pointsTransferCancelled';
      data = { ...common, reason, minBalance: MIN_POINTS_BALANCE };
      subject = 'Transfert de points annulé';
      paragraphs = [
        `Le transfert de ${amount} points ${role === 'receiver' ? `de ${counterpartName} vers votre compte` : `vers ${counterpartName}`} a été annulé${REASON_TEXT[reason] ? ` : ${REASON_TEXT[reason]}` : ' : une erreur technique a empêché son exécution'}.`,
        "Aucun point n'a été débité ni crédité.",
      ];
    } else if (linkedToDemand) {
      template = 'pointsTransferDemand';
      data = {
        ...common,
        balance: user.points,
        demandDate: demand ? formatDateFr(posterDayOf(demand)) : '',
        shift: demand?.posterShift?.shift?.name,
        typeText: demand ? demandTypeText(effectiveDemandType(demand)) : undefined,
      };
      subject = role === 'receiver' ? `Points reçus : ${signed}` : `Points débités : ${signed}`;
      paragraphs = [
        `${role === 'receiver' ? `${amount} points ont été crédités à votre solde` : `${amount} points ont été débités de votre solde`} (${transaction.description || 'demande acceptée'}, avec ${counterpartName}).`,
        `Nouveau solde : ${user.points} points.`,
      ];
    } else {
      template = 'pointsTransferManual';
      data = { ...common, balance: user.points, description: transaction.description };
      subject = `Vous avez reçu ${amount} points de ${counterpartName}`;
      paragraphs = [
        `${counterpartName} vous a transféré ${amount} points.`,
        transaction.description && `Message : ${transaction.description}`,
        `Nouveau solde : ${user.points} points.`,
      ];
    }

    mails.push(buildMail({ to: user.email, subject, template, data, text: plainText(user.name, ...paragraphs) }));
  }
  return mails;
}

const notifyPointTransfer = (transactionId, { event, reason }) => neverThrow('transfert de points', async () => {
  const transaction = await PointTransfer.findById(transactionId)
    .populate('sender', USER_FIELDS)
    .populate('receiver', USER_FIELDS);
  if (!transaction?.sender || !transaction.receiver) return { sent: 0 };

  const demand =
    event === 'completed' && transaction.request
      ? await Demand.findById(transaction.request).populate({ path: 'posterShift.shift', select: 'name' })
      : null;

  const mails = buildPointTransferMails(transaction, { event, reason, demand });
  if (!mails.length) return { sent: 0 };
  const { sent } = await emailService.sendMassEmail(mails);
  return { sent };
});

/** Prévient les personnes concernées qu'un transfert de points vient d'être exécuté (soldes déjà mis à jour) */
export const notifyPointTransferCompleted = (transactionId) => notifyPointTransfer(transactionId, { event: 'completed' });

/** Prévient les deux utilisateurs qu'un transfert de points n'aura pas lieu, avec la raison (voir plus haut) */
export const notifyPointTransferCancelled = (transactionId, reason) => notifyPointTransfer(transactionId, { event: 'cancelled', reason });
