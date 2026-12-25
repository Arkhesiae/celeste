// Modification importante (2026-11-29) : les comptes sont lus avec Pinia Colada ; le store `userStore` n'existe plus.
//  - une seule sorte de liste, rangée par **portée** (`'all'` ou un centre) : afficher un autre centre ne peut plus remplacer
//    celle dont mon profil et les noms dépendent ;
//  - l'**annuaire** (`useDirectory`) est la liste de mon centre, ou de tous pour l'administrateur principal ;
//  - après une écriture, les listes sont relues au lieu d'être retouchées à la main.
import { computed, toValue } from 'vue';
import { defineQuery, defineQueryOptions, useQuery } from '@pinia/colada';
import { userService } from '@/services/userService';
import { useAuthStore } from '@/stores/authStore';
import { KEYS, listOf, PEOPLE_CHANGE, useWrite } from '@/queries/shared';
import { sameId } from '@/utils/ids';

/** @param scope - `'all'` (tous ceux que le serveur m'autorise à voir) ou l'id d'un centre */
export const userListQuery = defineQueryOptions((scope) => ({
  key: [...KEYS.users, 'list', scope ?? ''],
  query: () => (scope === 'all' ? userService.getUsers() : userService.fetchUsersByCenter(scope)),
  enabled: !!scope,
}));

/** La portée de l'annuaire d'un compte (le store `auth`) */
export const directoryScope = ({ isMaster, userData }) => (isMaster ? 'all' : userData.centerId);

/** La liste de comptes qu'un écran affiche ; `scope` : valeur, ref ou fonction */
export function useUserList(scope) {
  const query = useQuery(() => userListQuery(toValue(scope)));
  return { ...query, users: listOf(query) };
}

export const useDirectory = defineQuery(() => {
  const authStore = useAuthStore();
  const { users, ...query } = useUserList(() => directoryScope(authStore));
  /** Un compte de l'annuaire */
  const getUser = (userId) => users.value.find((user) => sameId(user, userId));
  return { ...query, users, getUser };
});

/** Les membres d'un centre, rangés par équipe, et la frise de leurs équipes (sans elle, la liste reste affichée) */
export function useTeamMembers(centerId) {
  const grouped = useQuery({
    key: [...KEYS.users, 'by-team', centerId],
    query: () => userService.fetchUsersAndGroupByTeam(centerId),
  });
  const timeline = useQuery({
    key: [...KEYS.users, 'teams-timeline', centerId],
    query: () => userService.fetchTeamsTimeline(centerId),
  });
  return {
    usersGroupedByTeam: listOf(grouped),
    teamsTimeline: computed(() => timeline.data.value ?? null),
    refresh: grouped.refresh,
  };
}

/** Sans `confirm`, les écritures qui le demandent renvoient `{ needsApproval, ... }` et ne changent rien */
export function useUserActions() {
  const write = (action) => useWrite(action, PEOPLE_CHANGE);
  return {
    assignCenter: write((userId, centerId, { confirm = false } = {}) =>
      userService.assignCenter(userId, centerId, confirm),
    ),
    approvePendingUser: write((userId) => userService.approvePendingUser(userId)),
    deletePendingUser: write((userId) => userService.deletePendingUser(userId)),
    makeAdmin: write((userId) => userService.makeAdmin(userId)),
    removeAdmin: write((userId, { confirm = false } = {}) => userService.removeAdmin(userId, confirm)),
    deleteUser: write((userId, { confirm = false } = {}) => userService.deleteUser(userId, confirm)),
    deactivateUser: write((userId, { confirm = false } = {}) => userService.deactivateUser(userId, confirm)),
    reactivateUser: write((userId) => userService.reactivateUser(userId)),
  };
}
