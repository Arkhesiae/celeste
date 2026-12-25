import { AppError } from '../error/AppError.js';
import { assertEmail, assertId, assertObject, requiredText } from '../utils/validation.js';
import * as ticketService from '../services/ticket/index.js';

/**
 * Tickets : ce fichier ne fait que lire la requête, appeler le service (`services/ticket/`) et répondre.
 * Le rôle de l'appelant, la forme de `:id` et le centre du ticket sont déjà vérifiés par ticket.routes.js.
 */

const TICKET_TYPES = ['assistance', 'review', 'other'];
const TICKET_STATUSES = ['new', 'in_progress', 'done', 'closed'];

// Récupérer tous les tickets
const getTickets = async (req, res, next) => {
  try {
    res.json(await ticketService.getAllTickets(req.user.userId, req.query.archived === 'true'));
  } catch (error) {
    next(error);
  }
};

// Créer un nouveau ticket (route publique)
const createTicket = async (req, res, next) => {
  try {
    const { type, subject, email, message, centerId } = assertObject(req.body);
    if (!TICKET_TYPES.includes(type)) throw new AppError('Type invalide', 400);
    const ticket = await ticketService.createNewTicket({
      type,
      subject: requiredText(subject, 'Sujet'),
      email: assertEmail(email),
      message: requiredText(message, 'Message'),
      centerId: assertId(centerId, 'Centre'),
    });
    res.status(201).json(ticket);
  } catch (error) {
    next(error);
  }
};

// Marquer un ticket comme lu
const markAsRead = async (req, res, next) => {
  try {
    res.json(await ticketService.markTicketAsRead(req.params.id));
  } catch (error) {
    next(error);
  }
};

// Supprimer un ticket
const deleteTicket = async (req, res, next) => {
  try {
    await ticketService.removeTicket(req.params.id);
    res.json({ message: 'Ticket supprimé avec succès' });
  } catch (error) {
    next(error);
  }
};

// Mettre à jour le statut d'un ticket
const updateTicketStatus = async (req, res, next) => {
  try {
    const { ticketStatus } = assertObject(req.body);
    if (!TICKET_STATUSES.includes(ticketStatus)) throw new AppError('Statut invalide', 400);
    res.json(await ticketService.updateTicketStatus(req.params.id, ticketStatus));
  } catch (error) {
    next(error);
  }
};

// Envoyer une réponse à un ticket
const sendReply = async (req, res, next) => {
  try {
    const content = requiredText(assertObject(req.body).content, 'Contenu de la réponse');
    res.json(await ticketService.sendTicketReply(req.params.id, content, req.user));
  } catch (error) {
    next(error);
  }
};

// Archiver un ticket
const archiveTicket = async (req, res, next) => {
  try {
    res.json(await ticketService.archiveTicket(req.params.id));
  } catch (error) {
    next(error);
  }
};

// Restaurer un ticket archivé
const restoreTicket = async (req, res, next) => {
  try {
    res.json(await ticketService.restoreTicket(req.params.id));
  } catch (error) {
    next(error);
  }
};

export {
  getTickets,
  createTicket,
  markAsRead,
  deleteTicket,
  updateTicketStatus,
  sendReply,
  archiveTicket,
  restoreTicket,
};
