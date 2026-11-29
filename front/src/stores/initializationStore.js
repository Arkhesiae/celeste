// Modification importante (2026-11-29) : la page demandée avant le chargement est gardée en entier (adresse, paramètres et ancre) et
// n'est lue qu'une fois (`takePendingRoute` la rend et l'oublie). Avant, les paramètres étaient perdus, et « retour » ramenait sans fin
// à la même page (ancien problème connu #145).
import { defineStore, acceptHMRUpdate } from 'pinia';
import { ref } from 'vue';

export const useInitializationStore = defineStore('initialization', () => {
  // Les données du compte connecté sont chargées (voir composables/useAppInitialization.js)
  const isAppReady = ref(false);
  const pendingRoute = ref('');

  function setAppReady(value) {
    isAppReady.value = value;
  }

  /** @param {string} fullPath - `to.fullPath` : chemin, paramètres et ancre */
  function setPendingRoute(fullPath) {
    pendingRoute.value = fullPath;
  }

  /** La page à ouvrir après le chargement, rendue une seule fois ; '' sans page en attente */
  function takePendingRoute() {
    const route = pendingRoute.value;
    pendingRoute.value = '';
    return route;
  }

  return { isAppReady, pendingRoute, setAppReady, setPendingRoute, takePendingRoute };
});

if (import.meta.hot) import.meta.hot.accept(acceptHMRUpdate(useInitializationStore, import.meta.hot));
