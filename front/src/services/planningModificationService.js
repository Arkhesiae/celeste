import { apiFetch } from '../config/api';

export const planningModificationService = {
  async fetchEntries(userId, date) {
    return apiFetch(`/calendar-entry/${userId}?date=${encodeURIComponent(date)}`, {
      method: 'GET',
    });
  },

  async registerEntry(data) {
    return apiFetch(`/calendar-entry/register-entry`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  /** Note du jour (commentaire indépendant de la vacation et des entrées) ; un commentaire vide la supprime. Renvoie le jour recalculé. */
  async setDayComment(date, comment) {
    return apiFetch(`/calendar-entry/comment`, {
      method: 'PUT',
      body: JSON.stringify({ date, comment }),
    });
  },

  async deleteAssignment(userId, date) {
    return apiFetch(`/calendar-entry/delete-assignment`, {
      method: 'POST',
      body: JSON.stringify({ userId, date }),
    });
  },

  async undoMods(userId, date) {
    return apiFetch(`/calendar-entry/undo-mods`, {
      method: 'POST',
      body: JSON.stringify({ userId, date }),
    });
  },
};
