/**
 * Service pour gérer les appels API liés aux statistiques.
 * @module statService
 */
import { apiFetch } from '../config/api';

export const statService = {
  /**
   * Récupère toutes les statistiques de l'application.
   * @returns {Promise<Object>} Les statistiques (totalUsers, totalCenters, totalDemands).
   */
  async getStats() {
    const response = await apiFetch(`/stat`, {
      method: 'GET',
    });
    return response;
  },

  /**
   * Chiffres d'un centre pour le tableau de bord (membres du centre).
   * @param {string} centerId
   * @returns {Promise<Object>} voir backend/services/stat/stat.center.js
   */
  async getCenterStats(centerId) {
    return apiFetch(`/stat/center/${centerId}`, { method: 'GET' });
  },

  /**
   * Les chiffres de l'utilisateur connecté pour son profil.
   * @returns {Promise<Object>} voir backend/services/stat/stat.user.js
   */
  async getMyStats() {
    return apiFetch('/stat/me', { method: 'GET' });
  },
};
