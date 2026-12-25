import { formatDateFr } from '../../utils/dates/format.js';
import { isActiveAccount } from '../../utils/accounts.js';
import { SENDERS, buildMail, deliver, neverThrow, plainText, ticketTypeLabel } from './email.compose.js';

/**
 * Accusé de réception d'un ticket. La création de ticket est publique : il ne part qu'à l'adresse d'un compte existant
 * (`user`), jamais à une adresse quelconque saisie dans le formulaire (sinon il servirait à envoyer des mails à n'importe qui).
 * L'objet porte `[CELESTE-<shortId>]` : une réponse à ce mail rejoint le ticket (voir email.inbound.js). Ne lève jamais.
 */
export const notifyTicketReceived = (ticket, user) =>
  neverThrow('accusé de réception de ticket', async () => {
    if (!user?.email?.trim() || !isActiveAccount(user)) return { sent: 0 };

    return deliver(
      await buildMail({
        from: SENDERS.ticket,
        to: user.email,
        subject: `Ticket reçu [CELESTE-${ticket.shortId}]`,
        template: 'ticketReceived',
        data: {
          userName: user.name,
          ticketId: ticket.shortId,
          title: ticket.title,
          typeLabel: ticketTypeLabel(ticket.type),
          creationDate: formatDateFr(ticket.createdAt, { short: true }),
        },
        text: plainText(
          user.name,
          `Nous avons bien reçu votre ticket #${ticket.shortId} : ${ticket.title}.`,
          'Vous recevrez la réponse par e-mail. Pour ajouter une précision, répondez simplement à ce message.',
        ),
        headers: { 'Reply-To': SENDERS.ticket, 'X-Ticket-ID': ticket.shortId },
      }),
    );
  });
