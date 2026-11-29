// Modification importante (2026-11-29) : il ne reste qu'une façon d'afficher un message, `showNotification`. Les quatre anciennes
// (`showSuccess`, `showError`, `showInfo`, `showMessage`) et la seconde file sont supprimées : son composant
// (`AdditionnalSnackbar`) lisait un membre que le store n'exposait pas, il n'a jamais rien affiché.
import { defineStore, acceptHMRUpdate } from 'pinia';
import { ref } from 'vue';

/**
 * Les notifications en bas de l'écran (`components/Layout/GlobalSnackbar.vue` vide la file).
 * @module snackbarStore
 */
export const useSnackbarStore = defineStore('snackbar', () => {
  const messageQueue = ref([]);

  /**
   * @param {string} message
   * @param {string} [color] - couleur de l'icône
   * @param {string} [icon]
   * @param {number} [timeout] - en millisecondes
   */
  function showNotification(message, color = 'success', icon = 'mdi-check-circle', timeout = 3000) {
    messageQueue.value.push({ message, icon, timeout, iconColor: color });
  }

  return { messageQueue, showNotification };
});

if (import.meta.hot) import.meta.hot.accept(acceptHMRUpdate(useSnackbarStore, import.meta.hot));
