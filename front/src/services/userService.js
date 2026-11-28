/**
 * Service pour gérer les appels API liés aux utilisateurs.
 * @module userService
 */
import { apiFetch } from '../config/api';
import { API_URL } from '../config/api';
import { useAuthStore } from '../stores/authStore';

export const userService = {
  /**
   * Récupère tous les utilisateurs.
   * @returns {Promise<Array>} Liste des utilisateurs.
   */
  async getUsers() {
    const response = await apiFetch(`/user`, {
      method: 'GET',
    });
    return response;
  },

  /**
   * Récupère les utilisateurs d'un centre spécifique.
   * @param {string} centerId - L'ID du centre.
   * @returns {Promise<Array>} Liste des utilisateurs du centre.
   */
  async fetchUsersByCenter(centerId) {
    const response = await apiFetch(`/user/center/${centerId}`, {
      method: 'GET',
    });
    return response;
  },

  /**
   * Récupère un utilisateur par son ID.
   * @param {string} id - L'ID de l'utilisateur.
   * @returns {Promise<Object>} Les données de l'utilisateur.
   */
  async getUserById(id) {
    const response = await apiFetch(`/user/${id}`, {
      method: 'GET',
    });
    return response;
  },

  /**
   * Contrôle du temps de travail d'une période : temps travaillé de chaque jour, repos avant chaque vacation et périodes de
   * 7 jours glissantes (travail cumulé, plus long repos continu), avec les seuils appliqués.
   * @param {string} userId - L'ID de l'utilisateur.
   * @param {string} from - Premier jour (YYYY-MM-DD).
   * @param {string} to - Dernier jour (YYYY-MM-DD, 62 jours au plus après le premier).
   * @returns {Promise<{ period: Object, timeZone: string, limits: Object, days: Array, windows: Array }>}
   */
  async fetchWorkCheck(userId, from, to) {
    return apiFetch(`/user/${userId}/work-check?from=${from}&to=${to}`, {
      method: 'GET',
    });
  },

  /**
   * Supprime définitivement un utilisateur (administrateur principal). Sans `confirm`, rien n'est modifié : la réponse
   * `{ needsApproval, message, impact }` dit ce qui serait supprimé.
   * @param {string} id - L'ID de l'utilisateur à supprimer.
   * @param {boolean} [confirm]
   */
  async deleteUser(id, confirm = false) {
    const response = await apiFetch(`/user/${id}${confirm ? '?confirmed=true' : ''}`, {
      method: 'DELETE',
    });
    return response;
  },

  /**
   * Désactive un compte (administrateur). Sans `confirm`, rien n'est modifié : la réponse
   * `{ needsApproval, message, impact }` dit ce que la désactivation ferait.
   * @param {string} id - L'ID de l'utilisateur.
   * @param {boolean} [confirm]
   */
  async deactivateUser(id, confirm = false) {
    return apiFetch(`/user/${id}/deactivate`, {
      method: 'POST',
      body: JSON.stringify({ confirmed: confirm }),
    });
  },

  /**
   * Réactive un compte désactivé (administrateur).
   * @param {string} id - L'ID de l'utilisateur.
   */
  async reactivateUser(id) {
    return apiFetch(`/user/${id}/reactivate`, { method: 'POST' });
  },

  /**
   * Met à jour les préférences de l'utilisateur.
   * @param {string} userId - L'ID de l'utilisateur.
   * @param {Object} preferences - Les nouvelles préférences.
   * @returns {Promise<Object>} Les préférences mises à jour.
   */
  async updateUserPreferences(userId, preferences) {
    const response = await apiFetch(`/user/${userId}/preferences`, {
      method: 'PUT',
      body: JSON.stringify({ preferences }),
    });
    return response;
  },

  /**
   * Met à jour l'avatar d'un utilisateur.
   * @param {string} userId - L'ID de l'utilisateur.
   * @param {FormData} formData - Les données du formulaire contenant l'image.
   * @returns {Promise<Object>} Les données mises à jour de l'utilisateur.
   */
  async updateAvatar(userId, formData) {
    const authStore = useAuthStore();
    const response = await fetch(`${API_URL}/user/${userId}/avatar`, {
      method: 'POST',
      body: formData,
      headers: {
        Authorization: `Bearer ${authStore.accessToken}`,
      },
    });
    const data = await response.json(); // évite crash si pas de JSON
    return data;
  },

  /**
   * Récupère les utilisateurs groupés par équipe pour un centre.
   * @param {string} centerId - L'ID du centre.
   * @returns {Promise<Object>} Les utilisateurs groupés par équipe.
   */
  async fetchUsersAndGroupByTeam(centerId) {
    const response = await apiFetch(`/user/teams/${centerId}`, {
      method: 'GET',
    });
    return response;
  },

  /**
   * Frise des équipes d'un centre : pour chaque équipe, ses membres passés, actuels et à venir et leurs périodes
   * (permanent / renfort). Fenêtre par défaut : 3 mois avant et 9 mois après aujourd'hui.
   * @param {string} centerId - L'ID du centre.
   * @returns {Promise<{ window: { from: string, to: string }, teams: Array }>}
   */
  async fetchTeamsTimeline(centerId) {
    return apiFetch(`/user/teams/${centerId}/timeline`, { method: 'GET' });
  },

  /**
   * Frise des équipes d'un utilisateur (affectations permanentes et renforts sur la fenêtre).
   * @param {string} userId - L'ID de l'utilisateur.
   * @returns {Promise<{ window: { from: string, to: string }, teams: Array }>}
   */
  async fetchUserTeamTimeline(userId) {
    return apiFetch(`/user/${userId}/team-timeline`, { method: 'GET' });
  },

  /**
   * Récupère les occurrences d'équipe d'un utilisateur.
   * @param {string} userId - L'ID de l'utilisateur.
   * @returns {Promise<Array>} Liste des occurrences d'équipe.
   */
  async fetchTeamOccurrencesOfUser(userId) {
    const response = await apiFetch(`/user/${userId}/team-occurrences`, {
      method: 'GET',
    });
    return response;
  },

  /**
   * Récupère l'équipe actuelle d'un utilisateur.
   * @param {string} userId - L'ID de l'utilisateur.
   * @returns {Promise<Object>} Les données de l'équipe.
   */
  async fetchCurrentTeamOfUser(userId) {
    const response = await apiFetch(`/user/${userId}/current-team`, {
      method: 'GET',
    });
    return response;
  },

  /**
   * Approuve un utilisateur.
   * @param {string} userId - L'ID de l'utilisateur à approuver.
   * @returns {Promise<Object>} L'utilisateur approuvé.
   */
  async approvePendingUser(userId) {
    const response = await apiFetch(`/user/pending/${userId}/approve`, {
      method: 'POST',
    });
    return response;
  },

  /**
   * Supprime un utilisateur.
   * @param {string} userId - L'ID de l'utilisateur à supprimer.
   * @returns {Promise<void>}
   */
  async deletePendingUser(userId) {
    const response = await apiFetch(`/user/pending/${userId}`, {
      method: 'DELETE',
    });
    return response;
  },

  /**
   * Rend un utilisateur administrateur.
   * @param {string} userId - L'ID de l'utilisateur.
   * @returns {Promise<Object>} L'utilisateur mis à jour.
   */
  async makeAdmin(userId) {
    const response = await apiFetch(`/user/${userId}/make-admin`, {
      method: 'POST',
    });
    return response;
  },

  /**
   * Retire le statut administrateur d'un utilisateur.
   * @param {string} userId - L'ID de l'utilisateur.
   * @returns {Promise<Object>} L'utilisateur mis à jour.
   */
  async removeAdmin(userId, confirm = false) {
    const response = await apiFetch(`/user/${userId}/remove-admin`, {
      method: 'POST',
      body: JSON.stringify({ confirmed: confirm }),
    });
    return response;
  },

  /**
   * Assigne un utilisateur à un centre.
   * @param {string} userId - L'ID de l'utilisateur.
   * @param {string} centerId - L'ID du centre.
   * @returns {Promise<Object>} La réponse de l'assignation.
   */
  async assignCenter(userId, centerId, confirm = false) {
    const response = await apiFetch(`/user/${userId}/assign-center`, {
      method: 'POST',
      body: JSON.stringify({ centerId, confirmed: confirm }),
    });
    return response;
  },
};
