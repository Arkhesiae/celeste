// Modification importante (2026-11-29) : les bannières sont lues avec Pinia Colada ; le store `bannerStore` n'existe plus.
import { computed } from 'vue';
import { useQuery } from '@pinia/colada';
import { bannerService } from '@/services/bannerService';
import { firstLoad, KEYS, useWrite } from '@/queries/shared';

/** Les bannières du tableau de bord : les permanentes, et la première de celles qui restent à lire */
export function useActiveBanners() {
  const query = useQuery({ key: [...KEYS.banners, 'active'], query: () => bannerService.getActive() });
  return {
    ...query,
    permanentBanners: computed(() => query.data.value?.permanentBanners ?? []),
    currentBanner: computed(() => query.data.value?.nonPermanentBanners?.[0] ?? null),
  };
}

/** La liste de la page d'administration */
export function useAllBanners() {
  const query = useQuery({ key: [...KEYS.banners, 'all'], query: () => bannerService.getAll() });
  return { ...query, loading: firstLoad(query), allBanners: computed(() => query.data.value?.banners ?? []) };
}

export function useBannerActions() {
  const write = (action) => useWrite(action, [KEYS.banners]);
  return {
    acknowledge: write((id) => bannerService.acknowledge(id)),
    create: write((formData) => bannerService.create(formData)),
    update: write((id, formData) => bannerService.update(id, formData)),
    remove: write((id) => bannerService.remove(id)),
  };
}
