import { apiFetch } from '../config/api';

export const useOtpService = () => {
  const sendOtp = (email) =>
    apiFetch(`/otp/send`, {
      method: 'POST',
      body: JSON.stringify({ email }),
    });

  const verifyOtp = (email, otp) =>
    apiFetch(`/otp/verify`, {
      method: 'POST',
      body: JSON.stringify({ email, otp }),
    });

  return {
    sendOtp,
    verifyOtp,
  };
};
