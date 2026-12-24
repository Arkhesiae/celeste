import { fullName } from '../../utils/names.js';
import { isValidEmail } from '../../utils/validation.js';
import { AppError } from '../../error/AppError.js';
import { sendTicketReplyEmail } from '../email/email.ticketReply.js';
import { findTicketOrThrow, populateTicket } from './ticket.read.js';

/**
 * Envoie une réponse à un ticket
 * @param {string} ticketId - ID du ticket
 * @param {string} content - Contenu de la réponse
 * @param {Object} adminUser - Utilisateur admin qui répond
 * @returns {Promise<Object>} Ticket mis à jour avec population
 */
export const sendTicketReply = async (ticketId, content, adminUser) => {
  const ticket = await findTicketOrThrow(ticketId);
  if (!isValidEmail(ticket.senderEmail)) throw new AppError('Email invalide', 400);

  const adminName = adminUser.name && adminUser.lastName
    ? fullName(adminUser)
    : 'Support';

  ticket.shortId = ticket._id.toString().slice(-6);
  const { sent } = await sendTicketReplyEmail(ticket, content);
  // Sans mail parti, la réponse n'est pas enregistrée : le ticket ne doit pas se lire comme répondu
  if (!sent) throw new AppError("La réponse n'a pas pu être envoyée, réessayez dans quelques instants", 502);

  ticket.replies.push({
    content: content.trim(),
    senderEmail: adminUser.email,
    senderName: adminName,
    isFromAdmin: true,
    createdAt: new Date(),
  });

  ticket.replySent = true;
  await ticket.save();
  return populateTicket(ticket._id);
};
