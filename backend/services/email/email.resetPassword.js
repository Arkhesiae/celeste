import * as emailService from './email.transport.js';
import { AppError } from '../../error/AppError.js';
import { PASSWORD_RESET_VALIDITY_HOURS } from '../../config/auth.js';
import { SENDERS, buildMail, plainText } from './email.compose.js';

/**
 * Envoie le lien de réinitialisation du mot de passe. Lève quand le mail ne part pas : l'appelant retire alors le jeton.
 * @param {string} toEmail
 * @param {string} resetLink
 * @param {string} [userName] - prénom
 */
async function sendPasswordResetEmail(toEmail, resetLink, userName = '') {
  const result = await emailService.sendEmail(
    await buildMail({
      from: SENDERS.reset,
      to: toEmail,
      subject: 'Réinitialisation de votre mot de passe',
      template: 'resetPassword',
      data: { userName, resetLink, validityHours: PASSWORD_RESET_VALIDITY_HOURS },
      text: plainText(
        userName,
        `Vous avez demandé la réinitialisation de votre mot de passe. Ouvrez ce lien pour en créer un nouveau :\n${resetLink}`,
        `Ce lien est valable ${PASSWORD_RESET_VALIDITY_HOURS} heure(s). Si vous n'avez pas fait cette demande, ignorez ce message.`,
      ),
    }),
  );
  if (!result.sent) {
    throw new AppError(
      "Impossible d'envoyer l'e-mail de réinitialisation pour le moment, réessayez dans quelques instants",
      502,
    );
  }
  console.log('📧 Email de réinitialisation envoyé à:', toEmail);
}

export { sendPasswordResetEmail };
