/**
 * Service pour gérer les appels API liés aux demandes (remplacement, permutation ou les deux).
 * @module demandService
 */
import { apiFetch } from '../config/api';

export const demandService = {
  /**
   * Récupère les demandes d'un centre et les marque comme vues.
   * @param {Object} dates - Objet contenant les dates de début et de fin
   * @param {string} dates.startDate - Premier jour (`YYYY-MM-DD`)
   * @param {string} dates.endDate - Dernier jour (`YYYY-MM-DD`)
   * @param {string} [status] - Statut optionnel pour filtrer les demandes ('open', 'accepted', 'completed', 'cancelled')
   * @returns {Promise<Array>} Liste des demandes
   */
  async fetchAndMarkAsSeen(dates, status) {
    // Vérifier que les dates sont définies
    if (!dates || !dates.startDate || !dates.endDate) {
      throw new Error('Les dates de début et de fin sont requises');
    }

    // Préparer le corps de la requête
    const requestBody = {
      startDate: dates.startDate,
      endDate: dates.endDate,
    };

    // Ajouter le statut uniquement s'il est défini
    if (status && status !== 'undefined') {
      requestBody.status = status;
    }

    return apiFetch(`/demand/center`, {
      method: 'POST',
      body: JSON.stringify(requestBody),
    });
  },

  /**
   * Les points de l'utilisateur face à une demande qu'il s'apprête à publier : refus et solde prévisionnel.
   * @param {string} date - Jour de la vacation (YYYY-MM-DD)
   * @param {number} cost - Points de l'option la plus chère de la demande
   */
  async fetchPointsForecast(date, cost) {
    return apiFetch(`/demand/points-forecast?date=${date}&cost=${cost}`, { method: 'GET' });
  },

  /**
   * Crée une nouvelle demande.
   * @param {Object} demandData - Les données de la nouvelle demande.
   * @returns {Promise<Object>} La demande créée.
   */
  async createDemand(demandData) {
    return apiFetch(`/demand`, {
      method: 'POST',
      body: JSON.stringify(demandData),
    });
  },

  /**
   * Supprime une demande.
   * @param {string} demandId - L'ID de la demande.
   * @returns {Promise<void>}
   */
  async cancelDemand(demandId) {
    return apiFetch(`/demand/${demandId}/cancel`, {
      method: 'POST',
    });
  },

  /**
   * Accepte une demande.
   * @param {string} demandId - L'ID de la demande.
   * @returns {Promise<Object>} La demande acceptée.
   */
  async acceptDemand(demandId, confirm = false) {
    return apiFetch(`/demand/${demandId}/accept`, {
      method: 'POST',
      body: JSON.stringify({ confirmed: confirm }),
    });
  },

  /**
   * Vérifie le shift d'un utilisateur pour une date donnée.
   * @param {string} date - La date à vérifier.
   * @returns {Promise<Object>} Les informations du shift.
   */
  async checkUserShift(date) {
    return apiFetch(`/demand/check-shift/${date}`, {
      method: 'GET',
    });
  },

  /**
   * Échange les shifts entre deux utilisateurs.
   * @param {string} demandId - L'ID de la demande.
   * @returns {Promise<Object>} Les informations de l'échange.
   */
  async swapShifts(demandId, confirm = false) {
    return apiFetch(`/demand/${demandId}/swap`, {
      method: 'POST',
      body: JSON.stringify({ confirmed: confirm }),
    });
  },

  /**
   * Marque une demande comme intéressante.
   * @param {string} demandId - L'ID de la demande.
   * @returns {Promise<Object>} Les informations de la demande.
   */
  async markInterest(demandId) {
    return apiFetch(`/demand/${demandId}/interest`, {
      method: 'POST',
    });
  },

  /**
   * Annule l'acceptation d'une demande.
   * @param {string} demandId - L'ID de la demande.
   * @returns {Promise<Object>} La demande mise à jour.
   */
  async unacceptDemand(demandId) {
    return apiFetch(`/demand/${demandId}/withdraw`, {
      method: 'POST',
    });
  },

  /**
   * Recatégorise les demandes ouvertes pour une date donnée.
   * @param {Array<string>} demandIds - Liste des IDs de demandes à recatégoriser
   * @returns {Promise<Array>} Liste des demandes recatégorisées
   */
  async recategorizeDemands(demandIds) {
    return apiFetch(`/demand/recategorize`, {
      method: 'POST',
      body: JSON.stringify({ demandIds }),
    });
  },

  async fetchCompatibleSwitches(date) {
    return apiFetch(`/demand/compatible-switches/${date}`, {
      method: 'GET',
    });
  },

  /**
   * Récupère toutes les demandes d'un centre pour les admins.
   * @param {string} centerId - L'ID du centre.
   * @returns {Promise<Array>} Liste de toutes les demandes du centre.
   */
  async fetchAllCenterDemands(centerId) {
    return apiFetch(`/demand/center/${centerId}/all`);
  },

  /**
   * Récupère les compatibilités d'une demande.
   * @param {string} demandId - L'ID de la demande.
   * @returns {Promise<Object>} Les compatibilités de la demande.
   */
  async fetchCompatibility(demandId) {
    return apiFetch(`/demand/compatibility/${demandId}`);
  },

  /**
   * Marque une demande comme consultée.
   * @param {string} demandId - L'ID de la demande.
   * @returns {Promise<Object>} La demande mise à jour.
   */
  async consultDemand(demandId) {
    return apiFetch(`/demand/${demandId}/consult`, {
      method: 'POST',
    });
  },

  /**
   * Une demande avec ses vacations (sert à afficher la demande dont une autre dépend).
   * @param {string} demandId - L'ID de la demande.
   * @returns {Promise<Object>} La demande.
   */
  async getDemand(demandId) {
    return apiFetch(`/demand/${demandId}`, { method: 'GET' });
  },

  /**
   * Envoie le mail automatique d'administration pour une demande.
   * @param {string} demandId - L'ID de la demande.
   * @returns {Promise<Object>} Résultat de l'envoi.
   */
  async sendAdminMail(demandId) {
    return apiFetch(`/demand/${demandId}/send-email`, {
      method: 'POST',
    });
  },

  /**
   * Charge de demandes par jour d'un centre : demandes ouvertes et acceptées, en comptes seulement.
   * @param {string} centerId
   * @param {{ startDate: string, endDate: string }} dates - YYYY-MM-DD, 120 jours maximum
   * @returns {Promise<Array<{ date: string, open: number, accepted: number }>>} un élément par jour
   */
  async fetchDemandHeatmap(centerId, { startDate, endDate }) {
    const params = new URLSearchParams({ startDate, endDate });
    return apiFetch(`/demand/center/${centerId}/heatmap?${params}`, { method: 'GET' });
  },
};
