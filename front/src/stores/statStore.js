import { defineStore } from 'pinia';

import { statService } from '@/services/statService';

/**
 * Store Pinia pour gérer les statistiques de l'application.
 * @module statStore
 */
export const useStatStore = defineStore('stat', () => {
  // State
  const totalUsers = ref(0);
  const totalCenters = ref(0);
  const totalDemands = ref(0);
  const isLoading = ref(false);
  const error = ref(null);
  // Chiffres du centre de l'utilisateur (tableau de bord) ; null tant que rien n'est lu
  const centerStats = ref(null);

  // Getters
  const hasStats = () => {
    return totalUsers.value > 0 || totalCenters.value > 0 || totalDemands.value > 0;
  };

  const getStatsSummary = () => {
    return {
      totalUsers: totalUsers.value,
      totalCenters: totalCenters.value,
      totalDemands: totalDemands.value,
    };
  };

  // Actions
  /**
   * Récupère toutes les statistiques depuis l'API.
   */
  const fetchStats = async () => {
    try {
      isLoading.value = true;
      error.value = null;

      const stats = await statService.getStats();

      totalUsers.value = stats.data.totalUsers;
      totalCenters.value = stats.data.totalCenters;
      totalDemands.value = stats.data.totalDemands;
    } catch (err) {
      error.value = err.message || 'Erreur lors de la récupération des statistiques';
      console.error('Erreur lors de la récupération des statistiques:', err);
    } finally {
      isLoading.value = false;
    }
  };

  /**
   * Lit les chiffres d'un centre. En cas d'échec, `centerStats` revient à null : le tableau de bord masque alors la section.
   * @param {string} centerId
   */
  const fetchCenterStats = async (centerId) => {
    try {
      centerStats.value = await statService.getCenterStats(centerId);
    } catch (err) {
      centerStats.value = null;
      console.error('Erreur lors de la récupération des chiffres du centre:', err);
    }
  };

  /**
   * Réinitialise le store.
   */
  const resetStats = () => {
    totalUsers.value = 0;
    totalCenters.value = 0;
    totalDemands.value = 0;
    error.value = null;
    centerStats.value = null;
  };

  // Fin de session : les chiffres du centre sont ceux du compte ; les totaux sont publics (page d'accueil) et restent
  const emptyStore = () => {
    centerStats.value = null;
    error.value = null;
  };

  return {
    emptyStore,
    // State
    totalUsers,
    totalCenters,
    totalDemands,
    isLoading,
    error,
    centerStats,

    // Getters
    hasStats,
    getStatsSummary,

    // Actions
    fetchStats,
    fetchCenterStats,
    resetStats,
  };
});
