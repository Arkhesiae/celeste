// Modification importante (2026-11-29) :
//  - les équipes sont **rangées par centre** (`teamsOf(centerId)`) : afficher un autre centre ne remplace plus celles du mien.
//    `centerTeams` désigne désormais toujours les équipes de **mon** centre ;
//  - plus de `currentCenter` caché, dont les écritures dépendaient : le centre relu est celui de l'équipe modifiée ;
//  - « mon équipe » et les listes des centres ont chacune leur suivi de chargement : une demande rapide ne coupe plus
//    l'indicateur d'une demande lente ;
//  - la frise des équipes de l'utilisateur est bien vidée à la fin de session (elle ne l'était pas).
import { defineStore, acceptHMRUpdate } from 'pinia';
import { computed, ref } from 'vue';
import { teamService } from '@/services/teamService';
import { userService } from '@/services/userService';
import { useAuthStore } from '@/stores/authStore';
import { useLatestRequest } from '@/composables/useLatestRequest';

/**
 * Store Pinia pour gérer l'état des équipes.
 * @module teamStore
 */
export const useTeamStore = defineStore('team', () => {
  const authStore = useAuthStore();

  // ── Les équipes des centres ──
  const teams = ref([]); // toutes les équipes (administrateur principal)
  const teamsByCenter = ref({}); // { [centerId]: équipes }
  const lists = useLatestRequest();

  const teamsOf = (centerId) => teamsByCenter.value[centerId] ?? [];
  /** Les équipes de mon centre */
  const centerTeams = computed(() => teamsOf(authStore.userData.centerId));
  /** Une équipe d'un centre déjà chargé (sans appel réseau) */
  const getCenterTeam = (teamId) =>
    Object.values(teamsByCenter.value)
      .flat()
      .find((team) => team._id === teamId);
  const centerOfTeam = (teamId) =>
    Object.keys(teamsByCenter.value).find((centerId) => teamsOf(centerId).some((team) => team._id === teamId));

  /**
   * @param {string} centerId
   * @param {Object} [options]
   * @param {boolean} [options.publicList=false] - Liste publique (id et nom) pour l'inscription, sans connexion.
   */
  async function fetchCenterTeams(centerId, { publicList = false } = {}) {
    if (!centerId) return [];
    return lists.run(
      () => teamService.getTeams(centerId, { publicList }),
      (data) => (teamsByCenter.value[centerId] = data),
      centerId,
    );
  }

  function fetchAllTeams() {
    return lists.run(
      () => teamService.getAllTeams(),
      (data) => (teams.value = data),
      'all',
    );
  }

  /** Une écriture sur les équipes d'un centre, puis ce centre relu. Une réponse « à confirmer » n'a rien écrit */
  function writeThenReload(centerId, write) {
    return lists.track(async () => {
      const result = await write();
      if (centerId && !result?.needsApproval) {
        await fetchCenterTeams(centerId).catch((error) =>
          console.error('Erreur lors de la relecture des équipes :', error),
        );
      }
      return result;
    });
  }

  const addTeam = (centerId, name) => writeThenReload(centerId, () => teamService.createTeam({ centerId, name }));

  /** Sans `confirm`, rien n'est modifié : la réponse `{ needsApproval, team, from, members }` dit qui perd l'équipe */
  const deleteTeam = (teamId, { confirm = false, acknowledgeShortage = false } = {}) =>
    writeThenReload(centerOfTeam(teamId), () => teamService.deleteTeam(teamId, confirm, acknowledgeShortage));

  const renameTeam = (teamId, name) =>
    writeThenReload(centerOfTeam(teamId), () => teamService.renameTeam(teamId, { name }));

  const updateTeamCyclePosition = (teamId, position) =>
    writeThenReload(centerOfTeam(teamId), () => teamService.updateTeamCyclePosition(teamId, position));

  const updateTeamsOrder = (teamIds) =>
    writeThenReload(centerOfTeam(teamIds[0]), () => teamService.updateTeamsOrder(teamIds));

  /** Grille d'une équipe sur une courte période (non conservée dans le store : lecture à la demande) */
  const fetchTeamGrid = (teamId, startDate, endDate) => teamService.getTeamGrid(teamId, startDate, endDate);

  // ── Mon équipe ──
  const currentTeam = ref(null);
  const teamOccurrences = ref([]);
  const userTeamTimeline = ref(null); // { window, teams: [{ teamId, teamName, segments }] }
  const mine = useLatestRequest();

  function fetchCurrentTeamOfUser(userId) {
    return mine.run(
      () => userService.fetchCurrentTeamOfUser(userId),
      (data) => (currentTeam.value = data),
      'current',
    );
  }

  function fetchTeamOccurrencesOfUser(userId) {
    return mine.run(
      () => userService.fetchTeamOccurrencesOfUser(userId),
      (data) => (teamOccurrences.value = data),
      'occurrences',
    );
  }

  /** Non bloquant : une erreur laisse simplement la frise vide */
  async function fetchUserTeamTimeline(userId) {
    try {
      await mine.run(
        () => userService.fetchUserTeamTimeline(userId),
        (data) => (userTeamTimeline.value = data),
        'timeline',
      );
    } catch (err) {
      userTeamTimeline.value = null;
      console.error('Erreur lors de la récupération de la frise des équipes :', err);
    }
  }

  /** Une écriture sur les équipes d'un utilisateur, puis les siennes relues */
  function changeUserTeam(userId, write) {
    return mine.track(async () => {
      const result = await write();
      if (!result?.needsApproval) {
        await Promise.all([fetchTeamOccurrencesOfUser(userId), fetchCurrentTeamOfUser(userId)]).catch((error) =>
          console.error("Erreur lors de la relecture de l'équipe :", error),
        );
      }
      return result;
    });
  }

  /** `teamData` peut contenir `confirmed` et `replaceOccurrenceId` ; 409 → { needsApproval: true, ... } */
  const assignUserToTeam = (userId, teamData) =>
    changeUserTeam(userId, () => teamService.assignToTeam(userId, teamData));

  const deleteTeamOccurrence = (userId, occurrenceId, confirmed = false) =>
    changeUserTeam(userId, () => teamService.deleteTeamOccurrence(userId, occurrenceId, confirmed));

  // Fin de session
  function clearAccountData() {
    lists.cancel();
    mine.cancel();
    teams.value = [];
    teamsByCenter.value = {};
    currentTeam.value = null;
    teamOccurrences.value = [];
    userTeamTimeline.value = null;
  }

  return {
    teams,
    centerTeams,
    teamsOf,
    getCenterTeam,
    fetchCenterTeams,
    fetchAllTeams,
    addTeam,
    deleteTeam,
    renameTeam,
    updateTeamCyclePosition,
    updateTeamsOrder,
    fetchTeamGrid,
    currentTeam,
    teamOccurrences,
    userTeamTimeline,
    isLoading: mine.isPending,
    fetchCurrentTeamOfUser,
    fetchTeamOccurrencesOfUser,
    fetchUserTeamTimeline,
    assignUserToTeam,
    deleteTeamOccurrence,
    clearAccountData,
  };
});

if (import.meta.hot) import.meta.hot.accept(acceptHMRUpdate(useTeamStore, import.meta.hot));
