import * as emailService from './email.transport.js';
import Center from '../../models/Center.js';
import { fullName } from '../../utils/names.js';
import { formatDateFr } from '../../utils/dates/format.js';
import { buildMail, plainText, ticketTypeLabel } from './email.compose.js';

/**
 * Prévient les administrateurs d'un nouveau ticket
 * @param {string[]} adminEmails
 * @param {Object} ticket - le ticket créé
 * @param {Object} author - { name, lastName, email } de la personne qui l'a créé
 * @returns {Promise<Object>} résultat de l'envoi ({ total, sent, failed, errors })
 */
async function sendNewTicketEmail(adminEmails, ticket, author) {
  const center = await Center.findById(ticket.centerId);
  // Ticket local (pour les administrateurs du centre) ou global (pour le master)
  const isLocal = ticket.adminType === 'local';
  const centerLabel = center?.name ? `${center.name}${center.OACI ? ` (${center.OACI})` : ''}` : '';

  const data = {
    isLocal,
    ticketId: ticket.shortId || ticket._id.toString().slice(-6),
    typeLabel: ticketTypeLabel(ticket.type),
    authorName: fullName(author),
    authorEmail: author.email,
    title: ticket.title,
    content: ticket.content,
    centerName: centerLabel,
    creationDate: formatDateFr(ticket.createdAt, { short: true }),
  };

  return emailService.sendBulkEmail(adminEmails, buildMail({
    subject: isLocal && center?.name ? `Nouveau ticket local - ${center.name}` : 'Nouveau ticket',
    template: 'newTicket',
    data,
    text: plainText(
      null,
      isLocal ? 'Un ticket a été créé pour votre centre.' : 'Un ticket a été créé.',
      [
        `Ticket #${data.ticketId} (${data.typeLabel})`,
        `Sujet : ${data.title}`,
        `Auteur : ${data.authorName} (${data.authorEmail})`,
        centerLabel && `Centre : ${centerLabel}`,
        `Créé le : ${data.creationDate}`,
      ].filter(Boolean).join('\n'),
      `Message :\n${data.content}`,
      "Connectez-vous à l'interface d'administration pour répondre à ce ticket.",
    ),
  }));
}

export { sendNewTicketEmail };
