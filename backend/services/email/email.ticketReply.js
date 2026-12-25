import * as emailService from './email.transport.js';
import { SENDERS, buildMail, plainText } from './email.compose.js';

/**
 * Envoie une réponse de ticket par email. Renvoie le résultat du transport : l'appelant ne doit pas enregistrer la réponse comme
 * envoyée quand `sent` est faux. Le destinataire n'a pas forcément de compte : le mail ne le nomme pas.
 */
export const sendTicketReplyEmail = async ({ senderEmail, title, shortId }, replyContent) =>
  emailService.sendEmail(
    await buildMail({
      from: SENDERS.ticket,
      to: senderEmail,
      subject: `Re: Ticket [CELESTE-${shortId}]`,
      template: 'ticketReply',
      data: { replyContent, ticketId: shortId, title },
      text: plainText(
        null,
        `Votre ticket [CELESTE-${shortId}] « ${title} » a reçu une réponse de l'équipe support :`,
        replyContent,
        'Pour répondre, utilisez simplement « Répondre » dans votre messagerie : votre réponse sera associée à ce ticket.',
      ),
      headers: { 'Reply-To': SENDERS.ticket, 'X-Ticket-ID': shortId },
    }),
  );
