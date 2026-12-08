/**
 * Service pour gérer les appels API liés à la création de compte.
 * @module accountCreationService
 */
import { apiFetch } from '../config/api';

export const accountCreationService = {
  /**
   * Crée un nouveau compte utilisateur.
   * @param {Object} userData - Les données de l'utilisateur.
   * @returns {Promise<Object>} L'utilisateur créé.
   */
  async createAccount(userData) {
    return apiFetch(`/user/create`, {
      method: 'POST',
      body: JSON.stringify(userData),
    });
  },

  /**
   * Vérifie si un email est déjà utilisé.
   * @param {string} email - L'email à vérifier.
   * @returns {Promise<boolean>} True si l'email est disponible.
   */
  async checkEmailAvailability(email) {
    return apiFetch(`/user/check-email`, {
      method: 'POST',
      body: JSON.stringify({ email }),
    });
  },

  /**
   * Récupère les informations d'un utilisateur par son email.
   * @param {string} email - L'email de l'utilisateur.
   * @returns {Promise<Object>} Les informations de l'utilisateur.
   */
  async getUserInfo(email) {
    return apiFetch(`/user/info/${encodeURIComponent(email)}`, {
      method: 'GET',
    });
  },
};
