import crypto from 'crypto';
import { OTP_VALIDITY_MS } from '../config/auth.js';
import Otp from '../models/Otp.js';
import { AppError } from '../error/AppError.js';
import { assertEmail, requiredText } from '../utils/validation.js';
import * as emailService from '../services/email/index.js';

const generateOtp = () => {
  return crypto.randomInt(100000, 999999).toString();
};

export const sendOtp = async (req, res, next) => {
  try {
    const email = assertEmail(req.body.email);

    // Check if there is an OTP already for this email
    const existingOtp = await Otp.findOne({ email });

    if (existingOtp) {
      const timeSinceLastOtp = Math.floor((new Date() - existingOtp.createdAt) / 1000);
      // Le code précédent reste valable OTP_VALIDITY_MS : pas de nouvel envoi avant son expiration
      const secondsLeft = Math.max(0, OTP_VALIDITY_MS / 1000 - timeSinceLastOtp);
      const nextTryMinutes = Math.floor(secondsLeft / 60);
      const nextTrySeconds = secondsLeft % 60;

      throw new AppError(
        'Le code envoyé précédemment est toujours valide. Prochaine tentative dans ' +
          nextTryMinutes +
          'm' +
          nextTrySeconds +
          's',
        400,
      );
    }

    // Générer un nouveau code OTP
    const otp = generateOtp();
    const expiresAt = new Date(Date.now() + OTP_VALIDITY_MS);

    // En mode développement, afficher le code dans la console
    if (process.env.NODE_ENV !== 'production') {
      console.log('\n=== MODE DÉVELOPPEMENT ===');
      console.log(`📧 Email: ${email}`);
      console.log(`🔑 Code OTP: ${otp}`);
      console.log('========================\n');
    } else {
      // En production, envoyer l'email
      await emailService.sendOtpEmail(email.toLowerCase(), otp);
    }

    // Le code n'est enregistré qu'une fois envoyé : un envoi raté ne bloque pas l'utilisateur pendant la durée de validité
    await Otp.create({
      email,
      code: otp,
      expiresAt,
    });

    res.json({ message: 'Code OTP envoyé avec succès' });
  } catch (error) {
    next(error);
  }
};

export const verifyOtp = async (req, res, next) => {
  try {
    const email = assertEmail(req.body.email);
    const otp = requiredText(req.body.otp, 'Code OTP');

    // Rechercher l'OTP valide
    const otpRecord = await Otp.findOne({
      email,
      code: otp,
      expiresAt: { $gt: new Date() },
      isUsed: false,
    });

    if (!otpRecord) {
      throw new AppError('Code OTP invalide ou expiré', 400);
    }

    // Marquer l'OTP comme utilisé
    otpRecord.isUsed = true;
    await otpRecord.save();

    res.json({ verified: true, message: 'Code OTP vérifié avec succès' });
  } catch (error) {
    next(error);
  }
};
