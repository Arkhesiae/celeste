import { useOtpService } from '@/services/otpService';

// Les essais par adresse. Au niveau du module : ils restent si le composant est remonté. C'était un store Pinia, pour un seul composant.
// Cette limite n'est qu'un confort côté écran ; la protection contre les essais répétés relève du serveur (problème connu #117).
const requestsByEmail = new Map();
const MAX_ATTEMPTS = 3;

export function useOtp() {
  const otpService = useOtpService();

  const sendOtp = async (email) => {
    const response = await otpService.sendOtp(email);
    requestsByEmail.set(email, { attempts: 0 });
    return response;
  };

  const verifyOtp = async (email, otp) => {
    const request = requestsByEmail.get(email);
    if (!request) throw new Error('Aucune demande OTP en cours pour cet email');
    if (request.attempts >= MAX_ATTEMPTS) throw new Error('Nombre maximum de tentatives atteint');

    request.attempts++;
    const response = await otpService.verifyOtp(email, otp);
    if (response.verified) requestsByEmail.delete(email);
    return response.verified;
  };

  return { sendOtp, verifyOtp };
}
