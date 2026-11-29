// Modification importante (2026-11-29) : le suivi « dernière réponse seulement », écrit ici à la main, passe par `useLatestRequest`
// comme les autres stores. `isLoading` et `error`, que rien ne lisait, ne sont plus exposés.
import { defineStore, acceptHMRUpdate } from 'pinia';
import { ref } from 'vue';
import { userService } from '@/services/userService';
import { useLatestRequest } from '@/composables/useLatestRequest';

/**
 * Contrôle du temps de travail de l'utilisateur pour la période affichée par le calendrier : temps travaillé par jour,
 * repos avant chaque vacation, périodes de 7 jours glissantes. Les règles sont celles du serveur (voir
 * backend/services/user/user.workCheck.js) ; ce store ne fait que charger et garder le résultat.
 * @module workCheckStore
 */
export const useWorkCheckStore = defineStore('workCheck', () => {
  const daysByDate = ref({});
  const windows = ref([]);
  const limits = ref(null);
  const requests = useLatestRequest();

  /**
   * Ne lève jamais : un échec ne doit pas gêner le calendrier, les indicateurs disparaissent, rien d'autre.
   * @param {string} userId
   * @param {string} from - premier jour affiché
   * @param {string} to - dernier jour affiché
   */
  async function fetchWorkCheck(userId, from, to) {
    try {
      await requests.run(
        () => userService.fetchWorkCheck(userId, from, to),
        (data) => {
          daysByDate.value = Object.fromEntries(data.days.map((day) => [day.date, day]));
          windows.value = data.windows;
          limits.value = data.limits;
        },
      );
    } catch {
      if (requests.error.value) {
        // l'échec est celui de la dernière demande : les indicateurs de la période précédente ne valent plus
        daysByDate.value = {};
        windows.value = [];
      }
    }
  }

  function clearAccountData() {
    requests.cancel();
    daysByDate.value = {};
    windows.value = [];
    limits.value = null;
  }

  return { daysByDate, windows, limits, fetchWorkCheck, clearAccountData };
});

if (import.meta.hot) import.meta.hot.accept(acceptHMRUpdate(useWorkCheckStore, import.meta.hot));
