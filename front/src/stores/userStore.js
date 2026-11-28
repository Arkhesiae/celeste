import { defineStore } from 'pinia';
import { userService } from '@/services/userService';
import { useAuthStore } from '@/stores/authStore';

/**
 * Store Pinia pour gérer l'état des utilisateurs.
 * @module userStore
 */
export const useUserStore = defineStore('user', () => {
  // State
  const users = ref([]);
  const usersGroupedByTeam = ref([]);
  const teamsTimeline = ref(null); // { window, teams: [{ teamId, teamName, members: [...] }] }
  const currentUser = ref(null);
  const loading = ref(false);
  const error = ref(null);
  const authStore = useAuthStore();

  // Getters
  const getUsers = computed(() => users.value);
  const getUsersGroupedByTeam = computed(() => usersGroupedByTeam.value);
  const getCurrentUser = computed(() => currentUser.value);
  const isLoading = computed(() => loading.value);
  const getError = computed(() => error.value);

  // Actions
  /**
   * Récupère tous les utilisateurs.
   */
  const fetchUsers = async () => {
    try {
      loading.value = true;
      error.value = null;
      users.value = await userService.getUsers();
    } catch (err) {
      error.value = err.message || 'Erreur lors de la récupération des utilisateurs';
      throw err;
    } finally {
      loading.value = false;
    }
  };

  /**
   * Récupère les utilisateurs d'un centre spécifique.
   */
  const fetchUsersOfCenter = async () => {
    try {
      loading.value = true;
      error.value = null;
      users.value = await userService.fetchUsersByCenter(authStore.userData.centerId);
    } catch (err) {
      error.value = err.message || 'Erreur lors de la récupération des utilisateurs du centre';
      throw err;
    } finally {
      loading.value = false;
    }
  };

  /**
   * Récupère les utilisateurs d'un centre spécifique.
   */
  const fetchUsersByCenter = async (centerId) => {
    try {
      loading.value = true;
      error.value = null;
      console.log(centerId);
      users.value = await userService.fetchUsersByCenter(centerId);
    } catch (err) {
      error.value = err.message || 'Erreur lors de la récupération des utilisateurs du centre';
      throw err;
    } finally {
      loading.value = false;
    }
  };

  /**
   * Récupère l'utilisateur actuellement connecté.
   */
  const fetchCurrentUser = async () => {
    try {
      loading.value = true;
      error.value = null;
      currentUser.value = await userService.getUserById(authStore.userData.userId);
    } catch (err) {
      error.value = err.message || "Erreur lors de la récupération de l'utilisateur courant";
      throw err;
    } finally {
      loading.value = false;
    }
  };

  /**
   * Attribue un centre à un utilisateur.
   * @param {string} userId - L'ID de l'utilisateur.
   * @param {string} centerId - L'ID du centre.
   */
  const assignCenter = async (userId, centerId, { confirm = false } = {}) => {
    try {
      loading.value = true;
      error.value = null;
      const result = await userService.assignCenter(userId, centerId, confirm);
      if (!result?.needsApproval) await fetchUsers();
      return result;
    } catch (err) {
      error.value = err.message || "Erreur lors de l'attribution du centre";
      throw err;
    } finally {
      loading.value = false;
    }
  };

  /**
   * Approuve un utilisateur.
   * @param {string} userId - L'ID de l'utilisateur.
   */
  const approvePendingUser = async (userId) => {
    try {
      loading.value = true;
      error.value = null;
      await userService.approvePendingUser(userId);
      await fetchUsers();
    } catch (err) {
      error.value = err.message || "Erreur lors de l'approbation de l'utilisateur";
      throw err;
    } finally {
      loading.value = false;
    }
  };

  /**
   * Supprime un utilisateur.
   * @param {string} userId - L'ID de l'utilisateur.
   */
  const deletePendingUser = async (userId) => {
    try {
      loading.value = true;
      error.value = null;
      await userService.deletePendingUser(userId);
      await fetchUsers();
    } catch (err) {
      error.value = err.message || "Erreur lors de la suppression de l'utilisateur";
      throw err;
    } finally {
      loading.value = false;
    }
  };

  /**
   * Supprime définitivement un compte (voir userService.deleteUser). Sans `confirm`, renvoie l'impact et ne retire rien.
   * @param {string} userId - L'ID de l'utilisateur.
   * @param {{ confirm?: boolean }} [options]
   */
  const deleteUser = async (userId, { confirm = false } = {}) => {
    const result = await userService.deleteUser(userId, confirm);
    if (!result?.needsApproval) users.value = users.value.filter((user) => user._id !== userId);
    return result;
  };

  // La liste chargée est mise à jour sur place : elle peut être celle d'un centre, qu'un rechargement global remplacerait
  const patchUser = (userId, changes) => {
    users.value = users.value.map((user) => (user._id === userId ? { ...user, ...changes } : user));
  };

  /**
   * Désactive un compte (voir userService.deactivateUser). Sans `confirm`, renvoie l'impact et ne change rien.
   * @param {string} userId - L'ID de l'utilisateur.
   * @param {{ confirm?: boolean }} [options]
   */
  const deactivateUser = async (userId, { confirm = false } = {}) => {
    const result = await userService.deactivateUser(userId, confirm);
    if (!result?.needsApproval) patchUser(userId, { isActive: false, currentTeam: null, pendingCenterTransfer: null });
    return result;
  };

  /**
   * Réactive un compte désactivé.
   * @param {string} userId - L'ID de l'utilisateur.
   */
  const reactivateUser = async (userId) => {
    await userService.reactivateUser(userId);
    patchUser(userId, { isActive: true });
  };

  /**
   * Rend un utilisateur administrateur.
   * @param {string} userId - L'ID de l'utilisateur.
   */
  const makeAdmin = async (userId) => {
    try {
      loading.value = true;
      error.value = null;
      await userService.makeAdmin(userId);
      await fetchUsers();
    } catch (err) {
      error.value = err.message || "Erreur lors de la promotion de l'utilisateur en administrateur";
      throw err;
    } finally {
      loading.value = false;
    }
  };

  /**
   * Retire le statut administrateur d'un utilisateur.
   * @param {string} userId - L'ID de l'utilisateur.
   */
  const removeAdmin = async (userId, { confirm = false } = {}) => {
    try {
      loading.value = true;
      error.value = null;
      const result = await userService.removeAdmin(userId, confirm);
      if (!result?.needsApproval) await fetchUsers();
      return result;
    } catch (err) {
      error.value = err.message || 'Erreur lors du retrait du statut administrateur';
      throw err;
    } finally {
      loading.value = false;
    }
  };

  /**
   * Récupère les utilisateurs groupés par équipe pour un centre.
   * @param {string} centerId - L'ID du centre.
   */
  const fetchUsersAndGroupByTeam = async (centerId) => {
    try {
      loading.value = true;
      error.value = null;
      usersGroupedByTeam.value = await userService.fetchUsersAndGroupByTeam(centerId);
    } catch (err) {
      error.value = err.message || 'Erreur lors de la récupération des utilisateurs groupés par équipe';
      throw err;
    } finally {
      loading.value = false;
    }
  };

  /**
   * Charge la frise des équipes d'un centre (membres passés, actuels et à venir). Non bloquant : sans frise, la
   * liste des membres reste affichée.
   * @param {string} centerId - L'ID du centre.
   */
  const fetchTeamsTimeline = async (centerId) => {
    try {
      teamsTimeline.value = await userService.fetchTeamsTimeline(centerId);
    } catch (err) {
      teamsTimeline.value = null;
      console.error('Erreur lors de la récupération de la frise des équipes :', err);
    }
  };

  const emptyStore = () => {
    users.value = [];
    usersGroupedByTeam.value = [];
    teamsTimeline.value = null;
    currentUser.value = null;
    loading.value = false;
    error.value = null;
  };

  // Un utilisateur de la liste déjà chargée (sans appel réseau)
  const getUser = (userId) => users.value.find((user) => user._id === userId);

  return {
    // State
    users,
    usersGroupedByTeam,
    teamsTimeline,
    currentUser,
    loading,
    error,
    // Getters
    getUsers,
    getUsersGroupedByTeam,
    getCurrentUser,
    isLoading,
    getError,
    // Actions
    getUser,
    fetchUsers,
    fetchUsersOfCenter,
    fetchUsersByCenter,
    fetchCurrentUser,
    assignCenter,
    approvePendingUser,
    deletePendingUser,
    deleteUser,
    deactivateUser,
    reactivateUser,
    makeAdmin,
    removeAdmin,
    fetchUsersAndGroupByTeam,
    fetchTeamsTimeline,
    emptyStore,
  };
});
