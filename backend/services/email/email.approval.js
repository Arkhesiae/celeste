import * as emailService from './email.transport.js';
import { SENDERS, buildMail, plainText } from './email.compose.js';

/** Inscription approuvée ou rejetée : le compte est déjà modifié, un échec d'envoi se lit dans `sent` (le transport le journalise) */
const sendRegistrationEmail = async (user, { subject, template, text }) =>
  emailService.sendEmail(
    await buildMail({
      from: SENDERS.account(),
      to: user.email.toLowerCase(),
      subject,
      template,
      data: { userName: user.name },
      text: plainText(user.name, text),
    }),
  );

/** @param {{ email: string, name?: string }} user */
export const sendApprovalEmail = async (user) =>
  sendRegistrationEmail(user, {
    subject: 'Votre inscription a été approuvée',
    template: 'userApproval',
    text: 'Votre inscription a été approuvée. Vous pouvez désormais vous connecter à Céleste.',
  });

/** @param {{ email: string, name?: string }} user */
export const sendRejectionEmail = async (user) =>
  sendRegistrationEmail(user, {
    subject: 'Votre inscription a été rejetée',
    template: 'userRejection',
    text: "Votre inscription a été rejetée. Veuillez contacter l'administrateur du site pour plus d'informations.",
  });
