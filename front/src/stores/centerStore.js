import { defineStore } from 'pinia';

import { centerService } from '@/services/centerService';
import { teamService } from '@/services/teamService';

/**
 * Store Pinia pour gérer l'état des centres.
 * @module centerStore
 */
export const useCenterStore = defineStore('center', () => {
  // State
  const centers = ref([]);
  const currentCenter = ref(null);
  const loading = ref(false);
  const error = ref(null);
  const usersByCenter = ref({});
  const usersCountByCenter = ref({});
  const adminsByCenter = ref({});
  const activeRotationsByCenter = ref({});

  // Actions
  /** Carte des centres du tableau de bord (voir centerService.fetchCentersMap). */
  const fetchCentersMap = () => centerService.fetchCentersMap();

  /**
   * Récupère tous les centres.
   */
  const fetchCenters = async () => {
    try {
      loading.value = true;
      error.value = null;
      centers.value = await centerService.fetchCenters();
      return centers.value;
    } catch (err) {
      error.value = err.message || 'Erreur lors de la récupération des centres';
      throw err;
    } finally {
      loading.value = false;
    }
  };

  let centersRequest = null;

  /**
   * La liste des centres, pour qui n'a pas besoin de la relire (sinon : `fetchCenters`). Ceux qui la demandent en même temps
   * attendent la même requête.
   */
  const ensureCenters = async () => {
    if (centers.value.length) return centers.value;

    centersRequest ??= fetchCenters().finally(() => {
      centersRequest = null;
    });
    return centersRequest;
  };

  /**
   * Récupère les utilisateurs d'un centre spécifique.
   * @param {string} centerId - L'ID du centre.
   */
  const fetchUsersByCenter = async (centerId) => {
    try {
      console.log('fetchUsersByCenter', centerId);
      loading.value = true;
      error.value = null;
      const users = await centerService.fetchUsersByCenter(centerId);
      usersByCenter.value[centerId] = users;
    } catch (err) {
      error.value = err.message || 'Erreur lors de la récupération des utilisateurs du centre';
      throw err;
    } finally {
      loading.value = false;
    }
  };

  /**
   * Crée un nouveau centre.
   * @param {Object} centerData - Les données du nouveau centre.
   */
  const createCenter = async (centerData) => {
    try {
      loading.value = true;
      error.value = null;
      const newCenter = await centerService.createCenter(centerData);
      centers.value.push(newCenter);
    } catch (err) {
      error.value = err.message || 'Erreur lors de la création du centre';
      throw err;
    } finally {
      loading.value = false;
    }
  };

  /**
   * Met à jour un centre.
   * @param {string} centerId - L'ID du centre.
   * @param {Object} centerData - Les nouvelles données du centre.
   */
  const updateCenter = async (centerId, centerData) => {
    try {
      loading.value = true;
      error.value = null;
      const updatedCenter = await centerService.updateCenter(centerId, centerData);
      const index = centers.value.findIndex((c) => c._id === centerId);
      if (index !== -1) {
        centers.value[index] = updatedCenter;
      }
      if (currentCenter.value?._id === centerId) {
        currentCenter.value = updatedCenter;
      }
    } catch (err) {
      error.value = err.message || 'Erreur lors de la mise à jour du centre';
      throw err;
    } finally {
      loading.value = false;
    }
  };

  /**
   * Supprime un centre.
   * @param {string} centerId - L'ID du centre à supprimer.
   */
  const deleteCenter = async (centerId) => {
    try {
      loading.value = true;
      error.value = null;
      await centerService.deleteCenter(centerId);
      centers.value = centers.value.filter((c) => c._id !== centerId);
      if (currentCenter.value?._id === centerId) {
        currentCenter.value = null;
      }
    } catch (err) {
      error.value = err.message || 'Erreur lors de la suppression du centre';
      throw err;
    } finally {
      loading.value = false;
    }
  };

  /**
   * Récupère les rotations actives de tous les centres.
   */
  const fetchActiveRotations = async () => {
    try {
      loading.value = true;
      error.value = null;
      const data = await centerService.fetchActiveRotations();
      activeRotationsByCenter.value = data;
    } catch (err) {
      error.value = err.message || 'Erreur lors de la récupération des rotations actives';
      throw err;
    } finally {
      loading.value = false;
    }
  };

  /**
   * Récupère les rotations actives d'un centre spécifique.
   * @param {string} centerId - L'ID du centre.
   */
  const fetchActiveRotationOfCenter = async (centerId) => {
    try {
      loading.value = true;
      error.value = null;
      const data = await centerService.fetchActiveRotationOfCenter(centerId);
      activeRotationsByCenter.value[centerId] = data;
    } catch (err) {
      error.value = err.message || 'Erreur lors de la récupération des rotations actives du centre';
      throw err;
    } finally {
      loading.value = false;
    }
  };

  const fetchAdminsByCenter = async () => {
    try {
      loading.value = true;
      error.value = null;
      const response = await centerService.fetchAdminsByCenter();
      adminsByCenter.value = response;
    } catch (err) {
      error.value = err.message || 'Erreur lors de la récupération des administrateurs par centre';
      throw err;
    } finally {
      loading.value = false;
    }
  };

  const fetchUsersCountByCenter = async () => {
    try {
      loading.value = true;
      error.value = null;
      const response = await centerService.fetchUsersCountByCenter();
      usersCountByCenter.value = response;
    } catch (err) {
      error.value = err.message || "Erreur lors de la récupération du nombre d'utilisateurs par centre";
      throw err;
    } finally {
      loading.value = false;
    }
  };

  /**
   * Crée une équipe pour un centre.
   * @param {Object} teamData - Les données de la nouvelle équipe.
   * @returns {Promise<Object>} L'équipe créée.
   */
  const createTeam = async (teamData) => {
    try {
      loading.value = true;
      error.value = null;
      return await teamService.createTeam(teamData);
    } catch (err) {
      error.value = err.message || "Erreur lors de la création de l'équipe";
      throw err;
    } finally {
      loading.value = false;
    }
  };

  // Fin de session : ce qui dépend du compte. La liste des centres est publique (inscription, contact) et reste
  const emptyStore = () => {
    currentCenter.value = null;
    usersByCenter.value = {};
    usersCountByCenter.value = {};
    adminsByCenter.value = {};
    activeRotationsByCenter.value = {};
    loading.value = false;
    error.value = null;
  };

  return {
    // State
    centers,
    currentCenter,
    loading,
    error,
    usersByCenter,
    usersCountByCenter,
    adminsByCenter,
    activeRotationsByCenter,

    // Actions
    fetchCenters,
    ensureCenters,
    emptyStore,
    fetchCentersMap,
    fetchUsersByCenter,
    createCenter,
    updateCenter,
    deleteCenter,
    fetchActiveRotations,
    fetchActiveRotationOfCenter,
    fetchAdminsByCenter,
    fetchUsersCountByCenter,
    createTeam,
  };
});
