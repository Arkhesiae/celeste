// Modification importante (2026-11-29) : les chiffres sont lus avec Pinia Colada ; le store `statStore` n'existe plus.
import { computed, toValue } from 'vue';
import { useQuery } from '@pinia/colada';
import { statService } from '@/services/statService';
import { KEYS } from '@/queries/shared';

/** Les totaux publics du site (page d'accueil, financement) */
export function usePublicStats() {
  const query = useQuery({
    key: ['public', 'stats'],
    query: async () => (await statService.getStats()).data,
    staleTime: 60_000,
  });
  const total = (name) => computed(() => query.data.value?.[name] ?? 0);
  return {
    ...query,
    totalUsers: total('totalUsers'),
    totalCenters: total('totalCenters'),
    totalDemands: total('totalDemands'),
  };
}

/** Les chiffres d'un centre ; `null` tant qu'ils ne sont pas lus, ou s'ils ne peuvent pas l'être */
export function useCenterStats(centerId) {
  const query = useQuery(() => {
    const id = toValue(centerId);
    return { key: [...KEYS.stats, id ?? ''], query: () => statService.getCenterStats(id), enabled: !!id };
  });
  return { ...query, centerStats: computed(() => query.data.value ?? null) };
}
