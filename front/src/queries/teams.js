// Modification importante (2026-11-29) : les équipes sont lues avec Pinia Colada ; le store `teamStore` n'existe plus.
//  - les équipes sont rangées par centre ; les miennes (équipe du jour, historique, frise) ont chacune leur lecture ;
//  - une écriture périme les équipes et tout ce qui en découle (listes de membres, plannings, demandes).
import { computed, toValue } from 'vue';
import { defineQuery, defineQueryOptions, useQuery } from '@pinia/colada';
import { teamService } from '@/services/teamService';
import { userService } from '@/services/userService';
import { useAuthStore } from '@/stores/authStore';
import { firstLoad, KEYS, listOf, PEOPLE_CHANGE, useWrite } from '@/queries/shared';

export const centerTeamsQuery = defineQueryOptions((centerId) => ({
  key: [...KEYS.teams, 'center', centerId ?? ''],
  query: () => teamService.getTeams(centerId),
  enabled: !!centerId,
}));

export const currentTeamQuery = defineQueryOptions((userId) => ({
  key: [...KEYS.teams, 'current', userId ?? ''],
  query: () => userService.fetchCurrentTeamOfUser(userId),
  enabled: !!userId,
}));

/**
 * Le tableau de service d'un jour. Rangé avec le planning : une modification, un remplacement ou un changement de tour le fait relire.
 * @param centerId - Valeur, ref ou fonction
 * @param date - Jour `YYYY-MM-DD` : valeur, ref ou fonction
 */
export function useServiceBoard(centerId, date) {
  const query = useQuery(() => {
    const center = toValue(centerId);
    const day = toValue(date);
    return {
      key: [...KEYS.planning, 'service-board', center ?? '', day ?? ''],
      query: () => teamService.getServiceBoard(center, day),
      enabled: !!center && !!day,
      // Le jour précédent reste à l'écran pendant la lecture du suivant
      placeholderData: (previous) => previous,
    };
  });
  return { ...query, board: computed(() => query.data.value ?? null), loading: firstLoad(query) };
}

/** @param centerId - Valeur, ref ou fonction */
export function useCenterTeams(centerId) {
  const query = useQuery(() => centerTeamsQuery(toValue(centerId)));
  return { ...query, teams: listOf(query) };
}

/** Les équipes de mon centre, partagées par les cartes qui nomment une équipe */
export const useMyCenterTeams = defineQuery(() => {
  const authStore = useAuthStore();
  const { teams, ...query } = useCenterTeams(() => authStore.userData.centerId);
  const getTeam = (teamId) => teams.value.find((team) => team._id === teamId);
  return { ...query, teams, getTeam };
});

/** Toutes les équipes (administrateur principal seulement) */
export const useAllTeams = defineQuery(() => {
  const authStore = useAuthStore();
  const query = useQuery({
    key: [...KEYS.teams, 'all'],
    query: () => teamService.getAllTeams(),
    enabled: () => !!authStore.userData.isAdmin && authStore.userData.adminType === 'master',
  });
  return { ...query, teams: listOf(query) };
});

/** La liste publique (id et nom) d'un centre, pour l'inscription, sans connexion */
export function usePublicTeams(centerId) {
  const query = useQuery(() => {
    const id = toValue(centerId);
    return {
      key: ['public', 'teams', id ?? ''],
      query: () => teamService.getTeams(id, { publicList: true }),
      enabled: !!id,
    };
  });
  return { ...query, teams: listOf(query) };
}

/** Mon équipe du jour ; `null` sans équipe, `undefined` tant qu'elle n'est pas lue */
export const useMyTeam = defineQuery(() => {
  const authStore = useAuthStore();
  const query = useQuery(() => currentTeamQuery(authStore.userData.userId));
  return { ...query, currentTeam: query.data };
});

/** Mes occurrences d'équipe : `{ permanentTeam, temporaryTeam, nextOccurrences, allOccurrences }` ; `null` avant la lecture */
export function useMyTeamOccurrences() {
  const authStore = useAuthStore();
  const query = useQuery(() => {
    const userId = authStore.userData.userId;
    return {
      key: [...KEYS.teams, 'occurrences', userId ?? ''],
      query: () => userService.fetchTeamOccurrencesOfUser(userId),
      enabled: !!userId,
    };
  });
  return { ...query, teamOccurrences: computed(() => query.data.value ?? null), loading: firstLoad(query) };
}

/** La frise des équipes d'un utilisateur (`{ window, teams }`) ; `null` sans elle */
export function useUserTeamTimeline(userId) {
  const query = useQuery(() => {
    const id = toValue(userId);
    return {
      key: [...KEYS.teams, 'timeline', id ?? ''],
      query: () => userService.fetchUserTeamTimeline(id),
      enabled: !!id,
    };
  });
  return { ...query, userTeamTimeline: computed(() => query.data.value ?? null) };
}

export function useTeamActions() {
  const write = (action) => useWrite(action, PEOPLE_CHANGE);
  return {
    addTeam: write((centerId, name) => teamService.createTeam({ centerId, name })),
    // Sans `confirm`, rien n'est modifié : la réponse `{ needsApproval, team, from, members }` dit qui perd l'équipe
    deleteTeam: write((teamId, { confirm = false, acknowledgeShortage = false } = {}) =>
      teamService.deleteTeam(teamId, confirm, acknowledgeShortage),
    ),
    renameTeam: write((teamId, name) => teamService.renameTeam(teamId, { name })),
    updateTeamCyclePosition: write((teamId, position) => teamService.updateTeamCyclePosition(teamId, position)),
    updateTeamsOrder: write((teamIds) => teamService.updateTeamsOrder(teamIds)),
    // `teamData` peut contenir `confirmed` et `replaceOccurrenceId` ; 409 → { needsApproval: true, ... }
    assignUserToTeam: write((userId, teamData) => teamService.assignToTeam(userId, teamData)),
    leaveTeam: write((userId, confirmed = false) => teamService.leaveTeam(userId, confirmed)),
    deleteTeamOccurrence: write((userId, occurrenceId, confirmed = false) =>
      teamService.deleteTeamOccurrence(userId, occurrenceId, confirmed),
    ),
  };
}
