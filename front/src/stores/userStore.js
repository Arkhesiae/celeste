// Modification importante (2026-11-29) : **deux listes, deux portées**.
//  - `users` est l'**annuaire** : les comptes de mon centre (tous pour l'administrateur principal). Les noms, les avatars, les
//    pastilles et mon propre profil en dépendent ; il n'est jamais remplacé par les comptes d'un autre centre.
//  - `managedUsers` est la liste qu'un écran d'administration affiche (tous les comptes, ou ceux du centre choisi).
//  Avant, une seule liste servait aux deux : ouvrir un autre centre faisait disparaître les noms des collègues.
//  - Les écritures sont suivies d'une relecture des deux listes (une relecture ratée ne fait pas échouer une écriture faite) ;
//  - les getters qui ne faisaient que renommer un état (`getUsers`, `isLoading`...) et les actions jamais appelées sont supprimés.
import { defineStore, acceptHMRUpdate } from 'pinia';
import { ref } from 'vue';
import { userService } from '@/services/userService';
import { useAuthStore } from '@/stores/authStore';
import { useLatestRequest } from '@/composables/useLatestRequest';

/**
 * Store Pinia pour gérer l'état des utilisateurs.
 * @module userStore
 */
export const useUserStore = defineStore('user', () => {
  const authStore = useAuthStore();

  // État
  const users = ref([]); // annuaire
  const managedUsers = ref([]); // liste de l'écran d'administration en cours
  const usersGroupedByTeam = ref([]);
  const teamsTimeline = ref(null); // { window, teams: [{ teamId, teamName, members: [...] }] }
  const requests = useLatestRequest();
  // Comment relire la liste affichée après une écriture ; null tant qu'aucun écran n'en a chargé
  let loadManaged = null;

  // Getters
  /** Un compte déjà chargé (sans appel réseau) : celui de la liste affichée, sinon celui de l'annuaire */
  const getUser = (userId) =>
    managedUsers.value.find((user) => user._id === userId) ?? users.value.find((user) => user._id === userId);

  // Lectures
  /** L'annuaire : tous les comptes pour l'administrateur principal, sinon ceux de mon centre */
  function fetchDirectory() {
    const { isAdmin, adminType, centerId } = authStore.userData;
    const isMaster = isAdmin && adminType === 'master';
    return requests.run(
      () => (isMaster ? userService.getUsers() : userService.fetchUsersByCenter(centerId)),
      (data) => (users.value = data),
      'directory',
    );
  }

  function fetchInto(load) {
    loadManaged = load;
    return requests.run(load, (data) => (managedUsers.value = data), 'managed');
  }

  /** Liste d'administration : tous les comptes que le serveur m'autorise à voir (mon centre pour un administrateur local) */
  const fetchUsers = () => fetchInto(() => userService.getUsers());

  /** Liste d'administration : les comptes d'un centre */
  const fetchUsersByCenter = (centerId) => fetchInto(() => userService.fetchUsersByCenter(centerId));

  function fetchUsersAndGroupByTeam(centerId) {
    return requests.run(
      () => userService.fetchUsersAndGroupByTeam(centerId),
      (data) => (usersGroupedByTeam.value = data),
      'groups',
    );
  }

  /** Frise des équipes d'un centre. Non bloquant : sans frise, la liste des membres reste affichée */
  async function fetchTeamsTimeline(centerId) {
    try {
      await requests.run(
        () => userService.fetchTeamsTimeline(centerId),
        (data) => (teamsTimeline.value = data),
        'timeline',
      );
    } catch (err) {
      teamsTimeline.value = null;
      console.error('Erreur lors de la récupération de la frise des équipes :', err);
    }
  }

  // Écritures
  const reloadLists = () =>
    Promise.all([fetchDirectory(), loadManaged && fetchInto(loadManaged)]).catch((error) =>
      console.error('Erreur lors de la relecture des utilisateurs :', error),
    );

  /** Une écriture, puis les listes relues. Une réponse « à confirmer » n'a rien écrit : rien à relire */
  function writeThenReload(write) {
    return requests.track(async () => {
      const result = await write();
      if (!result?.needsApproval) await reloadLists();
      return result;
    });
  }

  const assignCenter = (userId, centerId, { confirm = false } = {}) =>
    writeThenReload(() => userService.assignCenter(userId, centerId, confirm));
  const approvePendingUser = (userId) => writeThenReload(() => userService.approvePendingUser(userId));
  const deletePendingUser = (userId) => writeThenReload(() => userService.deletePendingUser(userId));
  const makeAdmin = (userId) => writeThenReload(() => userService.makeAdmin(userId));
  const removeAdmin = (userId, { confirm = false } = {}) =>
    writeThenReload(() => userService.removeAdmin(userId, confirm));

  // Les listes chargées sont mises à jour sur place, sans les relire
  const updateLists = (change) => {
    users.value = change(users.value);
    managedUsers.value = change(managedUsers.value);
  };
  const patchUser = (userId, changes) =>
    updateLists((list) => list.map((user) => (user._id === userId ? { ...user, ...changes } : user)));

  /** Suppression définitive. Sans `confirm`, renvoie l'impact et ne retire rien */
  async function deleteUser(userId, { confirm = false } = {}) {
    const result = await userService.deleteUser(userId, confirm);
    if (!result?.needsApproval) updateLists((list) => list.filter((user) => user._id !== userId));
    return result;
  }

  /** Désactivation. Sans `confirm`, renvoie l'impact et ne change rien */
  async function deactivateUser(userId, { confirm = false } = {}) {
    const result = await userService.deactivateUser(userId, confirm);
    if (!result?.needsApproval) patchUser(userId, { isActive: false, currentTeam: null, pendingCenterTransfer: null });
    return result;
  }

  async function reactivateUser(userId) {
    await userService.reactivateUser(userId);
    patchUser(userId, { isActive: true });
  }

  // Fin de session
  function clearAccountData() {
    requests.cancel();
    loadManaged = null;
    users.value = [];
    managedUsers.value = [];
    usersGroupedByTeam.value = [];
    teamsTimeline.value = null;
  }

  return {
    users,
    managedUsers,
    usersGroupedByTeam,
    teamsTimeline,
    getUser,
    fetchDirectory,
    fetchUsers,
    fetchUsersByCenter,
    fetchUsersAndGroupByTeam,
    fetchTeamsTimeline,
    assignCenter,
    approvePendingUser,
    deletePendingUser,
    makeAdmin,
    removeAdmin,
    deleteUser,
    deactivateUser,
    reactivateUser,
    clearAccountData,
  };
});

if (import.meta.hot) import.meta.hot.accept(acceptHMRUpdate(useUserStore, import.meta.hot));
