import * as emailService from './email.transport.js';
import { AppError } from '../../error/AppError.js';
import { OTP_VALIDITY_MINUTES } from '../../config/auth.js';
import { SENDERS, buildMail, plainText } from './email.compose.js';

/**
 * Envoie un code de vérification. Lève quand le mail ne part pas : sans lui, l'utilisateur ne peut pas continuer.
 * @param {string} toEmail
 * @param {string} otp
 */
async function sendOtpEmail(toEmail, otp) {
  const result = await emailService.sendEmail(
    await buildMail({
      from: SENDERS.otp,
      to: toEmail,
      subject: 'Votre code de vérification',
      template: 'otp',
      data: { otpCode: otp, validityMinutes: OTP_VALIDITY_MINUTES },
      text: plainText(
        null,
        `Voici votre code de vérification : ${otp}\nIl est valable ${OTP_VALIDITY_MINUTES} minutes.`,
      ),
    }),
  );
  // `sendEmail` ne lève jamais : un échec d'envoi se lit dans `sent`
  if (!result.sent) {
    throw new AppError("Impossible d'envoyer le code pour le moment, réessayez dans quelques instants", 502);
  }
  console.log('📧 Email OTP envoyé à:', toEmail);
}

export { sendOtpEmail };
