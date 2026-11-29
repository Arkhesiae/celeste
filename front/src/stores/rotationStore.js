// Modification importante (2026-11-29) :
//  - `fetchRotations` lève ses erreurs (elles étaient avalées : les pages croyaient la lecture réussie) ;
//  - `loading` part à `false` et ne reste plus bloqué à `true` quand rien n'est lu ; il couvre toutes les lectures en cours ;
//  - les écritures partagent une seule fonction, `thenReload` (« écrire, puis relire le centre ») : une relecture ratée ne fait
//    plus échouer une écriture déjà faite.
import { defineStore, acceptHMRUpdate } from 'pinia';
import { ref } from 'vue';
import { rotationService } from '@/services/rotationService';
import { useLatestRequest } from '@/composables/useLatestRequest';

export const useRotationStore = defineStore('rotation', () => {
  // État, rangé par centre : les données d'un centre ne remplacent pas celles d'un autre
  const rotationsByCenterId = ref({}); // { [centerId]: { allRotations, sortedRotations } }
  const requests = useLatestRequest();

  // Getters
  const getRotationsForCenter = (centerId) => rotationsByCenterId.value[centerId] ?? [];

  /** Premier tour de service des centres déjà chargés qui vérifie `matches` ; null sinon */
  const findRotation = (matches) => {
    for (const data of Object.values(rotationsByCenterId.value)) {
      const rotation = data.allRotations?.find(matches);
      if (rotation) return rotation;
    }
    return null;
  };

  /** Un tour de service d'après son id */
  const findRotationById = (rotationId) => findRotation((candidate) => candidate._id === rotationId);

  /** Le tour de service qui contient une vacation (un de ses jours) */
  const findRotationOfShift = (shiftId) =>
    findRotation((candidate) => candidate.days?.some((day) => day._id === shiftId));

  /**
   * Tour de service actif d'un centre : celui dont la période contient le jour courant du centre (le serveur calcule le statut
   * dans le fuseau du centre, voir `listRotationsWithStatus`) ; null si aucun, ou tant que le centre n'est pas chargé.
   */
  const getActiveRotationForCenter = (centerId) =>
    getRotationsForCenter(centerId).sortedRotations?.find((rotation) => rotation.status === 'active') ?? null;

  // Lecture
  async function fetchRotations(centerId) {
    if (!centerId) return;
    await requests.run(
      () => rotationService.fetchRotations(centerId),
      (data) => (rotationsByCenterId.value[centerId] = data),
      centerId,
    );
  }

  // Écritures
  async function thenReload(centerId, write) {
    const result = await write();
    // Sans écriture (confirmation demandée), il n'y a rien à relire pour un jour ; les activations relisent quand même
    await fetchRotations(centerId).catch((error) =>
      console.error('Erreur lors de la relecture des tours de service :', error),
    );
    return result;
  }

  const saveRotation = (rotation) => thenReload(rotation.centerId, () => rotationService.createRotation(rotation));

  const updateRotation = (rotationId, updatedRotation) =>
    thenReload(updatedRotation.centerId, () => rotationService.updateRotation(rotationId, updatedRotation));

  const deleteRotation = (rotationId, centerId) =>
    thenReload(centerId, () => rotationService.deleteRotation(rotationId));

  const duplicateRotation = (rotationId, centerId) =>
    thenReload(centerId, () => rotationService.duplicateRotation(rotationId));

  /** Sans `confirm`, le serveur répond par un aperçu quand des demandes sont touchées */
  const setActiveRotation = (rotationId, activationDate, centerId, { confirm = false } = {}) =>
    thenReload(centerId, () => rotationService.setActiveRotation(rotationId, activationDate, confirm));

  const removeActivationDate = (rotationId, date, centerId, { confirm = false } = {}) =>
    thenReload(centerId, () => rotationService.removeActivationDate(rotationId, date, confirm));

  async function updateDayInRotation(rotationId, updatedDay, centerId, { confirm = false } = {}) {
    const result = await rotationService.updateDayInRotation(rotationId, updatedDay, confirm);
    if (result?.needsApproval) return result; // rien n'est écrit : à confirmer
    return thenReload(centerId, () => result);
  }

  // Fin de session
  function clearAccountData() {
    requests.cancel();
    rotationsByCenterId.value = {};
  }

  return {
    rotationsByCenterId,
    loading: requests.isPending,
    getRotationsForCenter,
    getActiveRotationForCenter,
    findRotationById,
    findRotationOfShift,
    fetchRotations,
    saveRotation,
    updateRotation,
    deleteRotation,
    duplicateRotation,
    setActiveRotation,
    removeActivationDate,
    updateDayInRotation,
    clearAccountData,
  };
});

if (import.meta.hot) import.meta.hot.accept(acceptHMRUpdate(useRotationStore, import.meta.hot));
