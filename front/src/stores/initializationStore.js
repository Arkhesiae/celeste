import { defineStore } from 'pinia';

export const useInitializationStore = defineStore('initialization', () => {
  // Les données du compte connecté sont chargées (voir composables/useAppInitialization.js)
  const isAppReady = ref(false);
  const pendingRoute = ref('');

  function setAppReady(value) {
    isAppReady.value = value;
  }

  function getPendingRoute() {
    return pendingRoute.value;
  }

  function setPendingRoute(route) {
    pendingRoute.value = route;
  }

  return {
    isAppReady,
    getPendingRoute,
    setPendingRoute,
    setAppReady,
  };
});
