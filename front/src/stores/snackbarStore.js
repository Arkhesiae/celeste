// Modification importante (2026-11-29) : il ne reste qu'une façon d'afficher un message, `showNotification`. Les quatre anciennes
// (`showSuccess`, `showError`, `showInfo`, `showMessage`) et la seconde file sont supprimées : son composant
// (`AdditionnalSnackbar`) lisait un membre que le store n'exposait pas, il n'a jamais rien affiché. `showError` (2026-12-08) est de retour, mais comme
// simple raccourci de `showNotification` pour les erreurs : une couleur et une icône pour toutes.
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

  /**
   * Une erreur, toujours de la même façon (couleur et icône) : à utiliser pour tout message d'échec plutôt que de répéter
   * `showNotification(message, 'onError', icône)`.
   * @param {string} message
   * @param {number} [timeout] - en millisecondes
   */
  function showError(message, timeout) {
    showNotification(message, 'onError', 'mdi-alert-circle-outline', timeout);
  }

  return { messageQueue, showNotification, showError };
});

if (import.meta.hot) import.meta.hot.accept(acceptHMRUpdate(useSnackbarStore, import.meta.hot));
