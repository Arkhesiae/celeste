// Modification importante (2026-11-29) :
//  - le store n'affiche plus de notifications : il lève ses erreurs, et la page décide du message (pages/admin/banners.vue) ;
//  - une lecture qui échoue lève aussi (le tableau de bord, qui peut s'en passer, le dit à l'appel) ;
//  - la fin de session vide aussi la pagination ; les getters que rien ne lisait ne sont plus exposés.
import { defineStore, acceptHMRUpdate } from 'pinia';
import { computed, ref } from 'vue';
import { bannerService } from '@/services/bannerService.js';
import { useLatestRequest } from '@/composables/useLatestRequest';

const FIRST_PAGE = { page: 1, limit: 20, total: 0, pages: 0 };

export const useBannerStore = defineStore('banner', () => {
  // ── État ──
  const permanentBanners = ref([]);
  const nonPermanentBanners = ref([]);
  const allBanners = ref([]); // page d'administration
  const pagination = ref({ ...FIRST_PAGE });
  const requests = useLatestRequest();
  const writes = useLatestRequest();

  // ── Getters ──
  const currentBanner = computed(() => nonPermanentBanners.value[0] ?? null);

  // ── Lectures ──
  function fetchActive() {
    return requests.run(
      () => bannerService.getActive(),
      (data) => {
        permanentBanners.value = data.permanentBanners ?? [];
        nonPermanentBanners.value = data.nonPermanentBanners ?? [];
      },
      'active',
    );
  }

  function fetchAll(params = {}) {
    return requests.run(
      () => bannerService.getAll(params),
      (data) => {
        allBanners.value = data.banners ?? [];
        pagination.value = data.pagination ?? pagination.value;
      },
      'all',
    );
  }

  // ── Actions ──
  async function acknowledge(id) {
    await bannerService.acknowledge(id);
    nonPermanentBanners.value = nonPermanentBanners.value.filter((banner) => banner._id !== id);
  }

  // ── Administration ──
  const create = (formData) =>
    writes.track(async () => {
      const data = await bannerService.create(formData);
      allBanners.value.unshift(data.banner);
      return data.banner;
    });

  const update = (id, formData) =>
    writes.track(async () => {
      const data = await bannerService.update(id, formData);
      const index = allBanners.value.findIndex((banner) => banner._id === id);
      if (index !== -1) allBanners.value[index] = data.banner;
      return data.banner;
    });

  const remove = (id) =>
    writes.track(async () => {
      await bannerService.remove(id);
      allBanners.value = allBanners.value.filter((banner) => banner._id !== id);
    });

  // ── Fin de session ──
  function clearAccountData() {
    requests.cancel();
    permanentBanners.value = [];
    nonPermanentBanners.value = [];
    allBanners.value = [];
    pagination.value = { ...FIRST_PAGE };
  }

  return {
    permanentBanners,
    allBanners,
    currentBanner,
    loading: requests.isPending,
    saving: writes.isPending,
    fetchActive,
    fetchAll,
    acknowledge,
    create,
    update,
    remove,
    clearAccountData,
  };
});

if (import.meta.hot) import.meta.hot.accept(acceptHMRUpdate(useBannerStore, import.meta.hot));
