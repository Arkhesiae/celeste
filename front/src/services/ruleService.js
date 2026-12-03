import { apiFetch } from '../config/api';

export const ruleService = {
  async getAllRules(centerId) {
    // Sans centre (administrateur principal) : pas de paramètre, le serveur répond pour tous (`centerId=null` serait refusé : 400)
    const response = await apiFetch(centerId ? `/rule?centerId=${centerId}` : '/rule', {
      method: 'GET',
    });
    return response;
  },

  async updateRule(name, centerId, data) {
    const response = await apiFetch(`/rule/${name}`, {
      method: 'PUT',
      body: JSON.stringify({ ...data, centerId }),
    });
    return response;
  },

  async toggleLock(name, locked) {
    const response = await apiFetch(`/rule/${name}/lock`, {
      method: 'PUT',
      body: JSON.stringify({ locked }),
    });
    return response;
  },

  async resetRule(name, centerId) {
    const response = await apiFetch(`/rule/${name}?centerId=${centerId}`, {
      method: 'DELETE',
    });
    return response;
  },
};
