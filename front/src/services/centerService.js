/**
 * Service pour gérer les appels API liés aux centres.
 * @module centerService
 */
import { apiFetch } from '../config/api';

export const centerService = {
  /**
   * Récupère tous les centres.
   * @returns {Promise<Array>} Liste des centres.
   */
  async fetchCenters() {
    return apiFetch(`/center`, {
      method: 'GET',
    });
  },

  /**
   * Carte du tableau de bord : position et demandes à venir (ouvertes / acceptées) de chaque centre.
   * `pendingLocations` : centres dont la position est encore en cours de recherche.
   * @returns {Promise<{ centers: Array<{ _id: string, name: string, OACI: string, latitude: number, longitude: number, open: number, accepted: number, isOwn: boolean }>, pendingLocations: number }>}
   */
  async fetchCentersMap() {
    return apiFetch(`/center/map`, { method: 'GET' });
  },

  /**
   * Récupère les utilisateurs d'un centre spécifique.
   * @param {string} centerId - L'ID du centre.
   * @returns {Promise<Array>} Liste des utilisateurs du centre.
   */
  async fetchUsersByCenter(centerId) {
    return apiFetch(`/user/center/${centerId}`, {
      method: 'GET',
    });
  },

  /**
   * Ajoute un nouveau centre.
   * @param {Object} newCenter - Les données du nouveau centre.
   * @returns {Promise<Object>} Le centre ajouté.
   */
  async createCenter(newCenter) {
    return apiFetch(`/center`, {
      method: 'POST',
      body: JSON.stringify(newCenter),
    });
  },

  /**
   * Supprime un centre.
   * @param {string} centerId - L'ID du centre à supprimer.
   * @returns {Promise<void>}
   */
  async deleteCenter(centerId) {
    return apiFetch(`/center/${centerId}`, {
      method: 'DELETE',
    });
  },

  /**
   * Récupère toutes les rotations actives de tous les centres.
   * @returns {Promise<Object>} Les rotations actives par centre.
   */
  async fetchActiveRotations() {
    return apiFetch(`/center/all-active-rotations`, {
      method: 'GET',
    });
  },

  /**
   * Récupère les administrateurs d'un centre spécifique.
   * @returns {Promise<Object>} Les administrateurs du centre.
   */
  async fetchAdminsByCenter() {
    return apiFetch(`/center/admins`, {
      method: 'GET',
    });
  },

  /**
   * Récupère le nombre d'utilisateurs par centre.
   * @returns {Promise<Object>} Le nombre d'utilisateurs par centre.
   */
  async fetchUsersCountByCenter() {
    return apiFetch(`/center/users/count`, {
      method: 'GET',
    });
  },
};
