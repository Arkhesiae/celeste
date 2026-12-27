import { Temporal } from 'temporal-polyfill';
import { useSnackbarStore } from '@/stores/snackbarStore';

/**
 * Filet de sécurité de l'application (`app.config.errorHandler`) : reçoit toute erreur levée dans un composant (rendu, watcher, hook, gestionnaire
 * d'événement, y compris une promesse rejetée qu'un gestionnaire retourne) et que rien n'a rattrapée. Sans lui, l'utilisateur ne voyait rien
 * (l'erreur n'allait qu'à la console) : le bouton semblait ne rien faire.
 * Un code qui rattrape lui-même son erreur (`try / catch`) ne passe pas ici.
 */
const GENERIC_MESSAGE = "Une erreur est survenue. Réessayez, et si elle persiste, contactez l'assistance.";
const REPEAT_DELAY_MS = 5000;

let lastMessage = null;
let lastShownAt = 0;

export function reportError(error, info) {
  if (error?.name === 'AbortError') return;
  console.error(`Erreur non gérée${info ? ` (${info})` : ''} :`, error);

  const message = error?.status && error?.message ? error.message : GENERIC_MESSAGE;
  const now = Temporal.Now.instant().epochMilliseconds;
  if (message === lastMessage && now - lastShownAt < REPEAT_DELAY_MS) return;
  lastMessage = message;
  lastShownAt = now;

  try {
    useSnackbarStore().showError(message, 6000);
  } catch {
    // Pinia pas encore installé (erreur au démarrage) : la console a déjà tout dit
  }
}

export default {
  install(app) {
    app.config.errorHandler = (error, _instance, info) => reportError(error, info);
  },
};
