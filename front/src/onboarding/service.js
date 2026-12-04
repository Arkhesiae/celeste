import { apiFetch } from '../config/api';

export const onboardingService = {
  /**
   * Ma progression dans le parcours de découverte.
   * @returns {Promise<Object>} voir backend/services/onboarding/onboarding.progress.js
   */
  async getMyProgress() {
    return apiFetch(`/onboarding`, { method: 'GET' });
  },

  /**
   * Combien de personnes ont acquis quoi (administrateurs : leur centre, tous pour le principal).
   * @returns {Promise<Object>} voir backend/services/onboarding/onboarding.statistics.js
   */
  async getStatistics() {
    return apiFetch(`/onboarding/statistics`, { method: 'GET' });
  },
};
