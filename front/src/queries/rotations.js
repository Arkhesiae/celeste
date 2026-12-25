// Modification importante (2026-11-29) : les tours de service sont lus avec Pinia Colada ; le store `rotationStore` n'existe plus.
//  - un composant dit de quel centre il a besoin avec `useRotations(centerId)` : la lecture est faite au besoin, partagée entre
//    les composants, et rangée par centre ;
//  - une écriture périme les tours de service et tout ce qui en découle (plannings, demandes).
import { computed, toValue } from 'vue';
import { defineQueryOptions, useQuery } from '@pinia/colada';
import { rotationService } from '@/services/rotationService';
import { firstLoad, KEYS, PLANNING_CHANGE, useWrite } from '@/queries/shared';
import { sameId } from '@/utils/ids';

export const rotationsQuery = defineQueryOptions((centerId) => ({
  key: [...KEYS.rotations, centerId ?? ''],
  query: () => rotationService.fetchRotations(centerId),
  enabled: !!centerId,
}));

/** @param centerId - Valeur, ref ou fonction ; sans centre, rien n'est lu */
export function useRotations(centerId) {
  // Les options reçoivent la valeur : la relecture d'une entrée ne peut pas y ranger les données d'un autre centre
  const query = useQuery(() => rotationsQuery(toValue(centerId)));

  /** Tous les tours de service du centre, avec leurs jours */
  const rotations = computed(() => query.data.value?.allRotations ?? []);
  /** Leurs périodes d'activation, avec un statut calculé par le serveur au jour du centre */
  const sortedRotations = computed(() => query.data.value?.sortedRotations ?? []);
  const activeRotation = computed(() => sortedRotations.value.find((period) => period.status === 'active') ?? null);
  const findRotation = (rotationId) => rotations.value.find((rotation) => sameId(rotation, rotationId)) ?? null;
  /** Les jours du tour actif (la période ne les porte pas) ; vide sans tour actif ou avant la lecture */
  const activeDays = computed(() => findRotation(activeRotation.value?._id)?.days ?? []);

  return { ...query, rotations, sortedRotations, activeRotation, activeDays, findRotation, loading: firstLoad(query) };
}

export function useRotationActions() {
  const write = (action) => useWrite(action, [KEYS.rotations, ...PLANNING_CHANGE]);
  return {
    saveRotation: write((rotation) => rotationService.createRotation(rotation)),
    updateRotation: write((rotationId, rotation) => rotationService.updateRotation(rotationId, rotation)),
    deleteRotation: write((rotationId) => rotationService.deleteRotation(rotationId)),
    duplicateRotation: write((rotationId) => rotationService.duplicateRotation(rotationId)),
    // Sans `confirm`, le serveur répond par un aperçu (`needsApproval`) quand des demandes sont touchées
    setActiveRotation: write((rotationId, date, { confirm = false } = {}) =>
      rotationService.setActiveRotation(rotationId, date, confirm),
    ),
    removeActivationDate: write((rotationId, date, { confirm = false } = {}) =>
      rotationService.removeActivationDate(rotationId, date, confirm),
    ),
    updateDayInRotation: write((rotationId, day, { confirm = false } = {}) =>
      rotationService.updateDayInRotation(rotationId, day, confirm),
    ),
  };
}
