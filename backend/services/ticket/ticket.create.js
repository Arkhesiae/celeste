import mongoose from 'mongoose';
import Ticket from '../../models/Ticket.js';
import User from '../../models/User.js';
import { AppError } from '../../error/AppError.js';
import { sendNewTicketEmail } from '../email/email.newTicket.js';
import { notifyTicketReceived } from '../email/email.ticketReceived.js';
import { populateTicket } from './ticket.read.js';
import { activeAccount } from '../../utils/accounts.js';
import { findLiveCenter } from '../center/center.find.js';

/**
 * Crée un nouveau ticket, transmis aux administrateurs locaux du centre choisi **et** à l'administrateur principal (seul à le
 * recevoir quand le centre n'a pas d'administrateur local)
 * @param {Object} ticketData - Données du ticket
 * @returns {Promise<Object>} Ticket créé avec population
 */
export const createNewTicket = async (ticketData) => {
  const { type, subject, email, message, centerId } = ticketData;
  await findLiveCenter(centerId);

  const masterAdmin = await User.findOne({ isAdmin: true, adminType: 'master' });
  if (!masterAdmin) throw new AppError('Aucun admin master trouvé', 404);

  const localAdmins = await User.find({ isAdmin: true, adminType: 'local', centerId, ...activeAccount() }).select(
    'email',
  );

  const sender = await User.findOne({ email });

  const ticketId = new mongoose.Types.ObjectId();
  const newTicket = await Ticket.create({
    _id: ticketId,
    // Numéro affiché dans les mails, et repéré dans l'objet des réponses reçues
    shortId: ticketId.toString().slice(-6),
    title: subject,
    content: message,
    type,
    senderEmail: email,
    centerId,
    senderId: sender?._id || null,
  });

  const populatedTicket = await populateTicket(newTicket._id);

  const userData = {
    email,
    name: sender?.name || 'Utilisateur',
    lastName: sender?.lastName || '',
  };

  // `MASTER_ADMIN_EMAIL` est l'adresse de support si elle est donnée ; sinon celle du compte principal
  const masterEmail = process.env.MASTER_ADMIN_EMAIL || masterAdmin.email;
  const adminEmails = [...new Set([...localAdmins.map((admin) => admin.email), masterEmail].filter(Boolean))];

  try {
    await sendNewTicketEmail(adminEmails, populatedTicket, userData);
  } catch (error) {
    console.error('Erreur envoi email notification ticket:', error);
  }

  await notifyTicketReceived(newTicket, sender);

  return populatedTicket;
};
