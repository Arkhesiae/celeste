import { apiFetch } from '../config/api';

export const ruleService = {
  async getAllRules(centerId) {
    // Sans centre (administrateur principal) : pas de paramètre, le serveur répond pour tous (`centerId=null` serait refusé : 400)
    return apiFetch(centerId ? `/rule?centerId=${centerId}` : '/rule', {
      method: 'GET',
    });
  },

  // Sans centre (administrateur principal) : la valeur par défaut
  async updateRule(name, centerId, data) {
    return apiFetch(centerId ? `/rule/center/${centerId}/${name}` : `/rule/${name}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },

  async toggleLock(name, locked) {
    return apiFetch(`/rule/${name}/lock`, {
      method: 'PUT',
      body: JSON.stringify({ locked }),
    });
  },

  async resetRule(name, centerId) {
    return apiFetch(`/rule/center/${centerId}/${name}`, {
      method: 'DELETE',
    });
  },
};
