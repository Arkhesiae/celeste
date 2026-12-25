import * as emailService from './email.transport.js';
import { buildMail, plainText } from './email.compose.js';

/**
 * Les mails d'une annonce, un par destinataire, qui y est salué par son prénom (fonction pure).
 * @param {Array<{ email: string, name?: string }>} recipients - sans `name`, le mail dit « Bonjour, »
 * @param {{ title: string, message: string, isGlobal: boolean, centerName?: string, announcementDate: string, announcementAuthor?: string }} announcement
 */
export async function buildAnnouncementMails(recipients, announcement) {
  const { title, message, announcementDate, announcementAuthor } = announcement;
  const signature = `Publié le ${announcementDate}${announcementAuthor ? ` par ${announcementAuthor}` : ''}`;
  return Promise.all(
    recipients.map(({ email, name }) =>
      buildMail({
        to: email,
        subject: title,
        template: 'announcement',
        data: { ...announcement, userName: name },
        text: plainText(name, title, message, signature),
      }),
    ),
  );
}

/** Envoie une annonce ; renvoie { total, sent, failed, errors } */
export const sendAnnouncementEmail = async (recipients, announcement) =>
  emailService.sendMassEmail(await buildAnnouncementMails(recipients, announcement));
