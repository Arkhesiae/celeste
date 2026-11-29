// Modification importante (2026-11-29) :
//  - créer ou supprimer un centre relit la liste **dans le store** : aucun écran ne peut plus l'oublier ;
//  - `loading` couvre toutes les lectures en cours (une lecture rapide ne coupe plus l'indicateur d'une lente), et les réponses
//    arrivées en retard ou après la déconnexion sont ignorées ;
//  - les membres que rien n'utilisait (`currentCenter`, `usersByCenter`, `updateCenter`, `createTeam`...) sont supprimés.
import { defineStore, acceptHMRUpdate } from 'pinia';
import { ref } from 'vue';
import { centerService } from '@/services/centerService';
import { useLatestRequest } from '@/composables/useLatestRequest';

/**
 * Store Pinia pour gérer l'état des centres.
 * @module centerStore
 */
export const useCenterStore = defineStore('center', () => {
  // État
  const centers = ref([]); // liste publique
  const usersCountByCenter = ref({});
  const adminsByCenter = ref({});
  const activeRotationsByCenter = ref({});
  const requests = useLatestRequest();

  // La liste des centres
  /** Relit tous les centres */
  function fetchCenters() {
    return requests.run(
      () => centerService.fetchCenters(),
      (data) => (centers.value = data),
      'centers',
    );
  }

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

  /** Carte des centres du tableau de bord (voir centerService.fetchCentersMap), non conservée dans le store */
  const fetchCentersMap = () => centerService.fetchCentersMap();

  // Chiffres d'administration
  const fetchInto = (target, load, key) => requests.run(load, (data) => (target.value = data), key);

  const fetchUsersCountByCenter = () =>
    fetchInto(usersCountByCenter, () => centerService.fetchUsersCountByCenter(), 'counts');
  const fetchAdminsByCenter = () => fetchInto(adminsByCenter, () => centerService.fetchAdminsByCenter(), 'admins');
  const fetchActiveRotations = () =>
    fetchInto(activeRotationsByCenter, () => centerService.fetchActiveRotations(), 'rotations');

  function fetchActiveRotationOfCenter(centerId) {
    return requests.run(
      () => centerService.fetchActiveRotationOfCenter(centerId),
      (data) => (activeRotationsByCenter.value[centerId] = data),
      `rotation:${centerId}`,
    );
  }

  // Écritures
  function writeThenReload(write) {
    return requests.track(async () => {
      await write();
      await fetchCenters().catch((error) => console.error('Erreur lors de la relecture des centres :', error));
    });
  }

  const createCenter = (centerData) => writeThenReload(() => centerService.createCenter(centerData));
  const deleteCenter = (centerId) => writeThenReload(() => centerService.deleteCenter(centerId));

  // Fin de session : ce qui dépend du compte. La liste des centres est publique (inscription, contact) et reste
  function clearAccountData() {
    requests.cancel();
    usersCountByCenter.value = {};
    adminsByCenter.value = {};
    activeRotationsByCenter.value = {};
  }

  return {
    centers,
    usersCountByCenter,
    adminsByCenter,
    activeRotationsByCenter,
    loading: requests.isPending,
    fetchCenters,
    ensureCenters,
    fetchCentersMap,
    fetchUsersCountByCenter,
    fetchAdminsByCenter,
    fetchActiveRotations,
    fetchActiveRotationOfCenter,
    createCenter,
    deleteCenter,
    clearAccountData,
  };
});

if (import.meta.hot) import.meta.hot.accept(acceptHMRUpdate(useCenterStore, import.meta.hot));
