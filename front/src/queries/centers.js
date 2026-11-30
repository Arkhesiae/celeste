// Modification importante (2026-11-29) : les centres sont lus avec Pinia Colada ; le store `centerStore` n'existe plus.
//  - un composant qui appelle `useCenters()` obtient la liste, chargée au besoin ;
//  - la liste reste fraîche une minute, puis elle est relue au prochain affichage ;
//  - sa clé commence par `public` : la liste sert aussi sans connexion et reste après une déconnexion.
import { computed } from 'vue';
import { defineQuery, defineQueryOptions, useQuery } from '@pinia/colada';
import { centerService } from '@/services/centerService';
import { KEYS, listOf, useWrite } from '@/queries/shared';

const DEFAULT_TIME_ZONE = 'Europe/Paris';

export const centersQuery = defineQueryOptions({
  key: KEYS.centers,
  query: () => centerService.fetchCenters(),
  staleTime: 60_000,
  gcTime: false,
});

/** La liste des centres, partagée par tous ceux qui l'affichent. `await refresh()` attend qu'elle soit là */
export const useCenters = defineQuery(() => {
  const query = useQuery(centersQuery);
  const centers = listOf(query);
  const findCenter = (centerId) => centers.value.find((center) => center._id === centerId) ?? null;
  /** Le fuseau d'un centre ; celui par défaut tant que la liste n'est pas là */
  const timeZoneOf = (centerId) => findCenter(centerId)?.timeZone || DEFAULT_TIME_ZONE;
  return { ...query, centers, findCenter, timeZoneOf };
});

/** Les chiffres de la page des centres (administrateur principal) */
export function useCentersAdminData() {
  const adminData = (key, load) => {
    const query = useQuery({ key, query: load });
    return { data: computed(() => query.data.value ?? {}), refresh: query.refresh };
  };
  return {
    usersCount: adminData([...KEYS.centerAdmin, 'user-counts'], () => centerService.fetchUsersCountByCenter()),
    admins: adminData([...KEYS.centerAdmin, 'admins'], () => centerService.fetchAdminsByCenter()),
    // Rangé avec les tours de service : leurs écritures le périment aussi
    activeRotations: adminData([...KEYS.rotations, 'all-active'], () => centerService.fetchActiveRotations()),
  };
}

export function useCenterActions() {
  const stale = [KEYS.centers, KEYS.centerAdmin, KEYS.users];
  return {
    createCenter: useWrite((center) => centerService.createCenter(center), stale),
    deleteCenter: useWrite((centerId) => centerService.deleteCenter(centerId), stale),
  };
}
