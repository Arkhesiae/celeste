import { apiFetch } from '../config/api';

export const ruleService = {
  async getAllRules(centerId) {
    // Sans centre (administrateur principal) : pas de paramètre, le serveur répond pour tous (`centerId=null` serait refusé : 400)
    return apiFetch(centerId ? `/rule?centerId=${centerId}` : '/rule', {
      method: 'GET',
    });
  },

  async updateRule(name, centerId, data) {
    return apiFetch(`/rule/${name}`, {
      method: 'PUT',
      body: JSON.stringify({ ...data, centerId }),
    });
  },

  async toggleLock(name, locked) {
    return apiFetch(`/rule/${name}/lock`, {
      method: 'PUT',
      body: JSON.stringify({ locked }),
    });
  },

  async resetRule(name, centerId) {
    return apiFetch(`/rule/${name}?centerId=${centerId}`, {
      method: 'DELETE',
    });
  },
};
