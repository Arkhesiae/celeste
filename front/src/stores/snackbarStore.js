// Un message en bas de l'écran : `showSuccess` quand une action a réussi, `showError` quand elle a échoué, et rien d'autre : la couleur et
// l'icône ne se choisissent pas à l'appel.
import { defineStore, acceptHMRUpdate } from 'pinia';
import { ref } from 'vue';

/**
 * Les notifications en bas de l'écran (`components/Layout/GlobalSnackbar.vue` vide la file).
 * @module snackbarStore
 */
export const useSnackbarStore = defineStore('snackbar', () => {
  const messageQueue = ref([]);

  const show = (message, color, icon, timeout = 3000) => {
    messageQueue.value.push({ message, icon, timeout, iconColor: color });
  };

  /** Une réussite, toujours de la même façon (couleur et icône) */
  function showSuccess(message, timeout) {
    show(message, 'success', 'mdi-check-circle', timeout);
  }

  /** Une erreur, toujours de la même façon (couleur et icône) */
  function showError(message, timeout) {
    show(message, 'onError', 'mdi-alert-circle-outline', timeout);
  }

  return { messageQueue, showSuccess, showError };
});

if (import.meta.hot) import.meta.hot.accept(acceptHMRUpdate(useSnackbarStore, import.meta.hot));
