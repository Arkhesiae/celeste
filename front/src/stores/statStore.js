// Modification importante (2026-11-29) : `fetchStats` renvoie les chiffres et lève ses erreurs (l'appelant décide) ; les membres que
// rien n'utilisait (`hasStats`, `getStatsSummary`, `resetStats`, `isLoading`, `error`) sont supprimés.
import { defineStore, acceptHMRUpdate } from 'pinia';
import { ref } from 'vue';
import { statService } from '@/services/statService';
import { useLatestRequest } from '@/composables/useLatestRequest';

/**
 * Deux ensembles sans lien : les totaux publics du site (page d'accueil) et les chiffres du centre de l'utilisateur.
 * @module statStore
 */
export const useStatStore = defineStore('stat', () => {
  // Totaux publics
  const totalUsers = ref(0);
  const totalCenters = ref(0);
  const totalDemands = ref(0);
  // Chiffres du centre de l'utilisateur (tableau de bord) ; null tant que rien n'est lu
  const centerStats = ref(null);
  const publicRequests = useLatestRequest();
  const centerRequests = useLatestRequest();

  function fetchStats() {
    return publicRequests.run(
      () => statService.getStats(),
      ({ data }) => {
        totalUsers.value = data.totalUsers;
        totalCenters.value = data.totalCenters;
        totalDemands.value = data.totalDemands;
      },
    );
  }

  /** Non bloquant : en cas d'échec, `centerStats` revient à null et le tableau de bord masque la section */
  async function fetchCenterStats(centerId) {
    try {
      await centerRequests.run(
        () => statService.getCenterStats(centerId),
        (data) => (centerStats.value = data),
      );
    } catch (err) {
      centerStats.value = null;
      console.error('Erreur lors de la récupération des chiffres du centre:', err);
    }
  }

  // Fin de session : les chiffres du centre sont ceux du compte ; les totaux sont publics et restent
  function clearAccountData() {
    centerRequests.cancel();
    centerStats.value = null;
  }

  return {
    totalUsers,
    totalCenters,
    totalDemands,
    centerStats,
    fetchStats,
    fetchCenterStats,
    clearAccountData,
  };
});

if (import.meta.hot) import.meta.hot.accept(acceptHMRUpdate(useStatStore, import.meta.hot));
