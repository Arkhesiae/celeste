import { apiFetch } from '../config/api';

export const onboardingService = {
  /**
   * Ma progression dans le parcours de découverte.
   * @returns {Promise<Object>} voir backend/services/onboarding/onboarding.progress.js
   */
  async getMyProgress() {
    return apiFetch(`/onboarding`, { method: 'GET' });
  },
};
