import { apiFetch } from '../config/api';

export const profileService = {
  /**
   * Met à jour l'email de l'utilisateur.
   * @param {string} newEmail - Le nouvel email.
   * @returns {Promise<Object>} La réponse du serveur.
   */
  async updateEmail(newEmail) {
    return apiFetch(`/user/update-email`, {
      method: 'POST',
      body: JSON.stringify({ email: newEmail }),
    });
  },

  /**
   * Met à jour le numéro de téléphone de l'utilisateur.
   * @param {string} newPhone - Le nouveau numéro de téléphone.
   * @returns {Promise<Object>} La réponse du serveur.
   */
  async updatePhone(newPhone) {
    return apiFetch(`/user/update-phone`, {
      method: 'POST',
      body: JSON.stringify({ phone: newPhone }),
    });
  },

  /**
   * Supprime le numéro de téléphone de l'utilisateur.
   * @returns {Promise<Object>} La réponse du serveur.
   */
  async deletePhone() {
    return apiFetch(`/user/delete-phone`, {
      method: 'DELETE',
    });
  },

  /**
   * Met à jour la date de naissance de l'utilisateur.
   * @param {string} newBirthDate - La nouvelle date de naissance.
   * @returns {Promise<Object>} La réponse du serveur.
   */
  async updateBirthDate(newBirthDate) {
    return apiFetch(`/user/update-birthDate`, {
      method: 'POST',
      body: JSON.stringify({ birthDate: newBirthDate }),
    });
  },
};
