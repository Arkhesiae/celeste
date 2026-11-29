import { getActivePinia, getStores } from 'pinia';
import { resetTabs } from '@/router/tabMemory.js';

// Fin de session : chaque store déjà créé qui garde des données d'un compte les vide par sa fonction `clearAccountData`. Un store ajouté
// plus tard est vidé sans rien changer ici, à condition d'exposer cette fonction ; `dialog` n'en a pas, exprès (la fenêtre qui explique
// la déconnexion doit rester ouverte). `getStores` est l'API publique de Pinia (elle remplace la table interne `pinia._s`).
// On n'appelle pas `$reset` : dans un store écrit en « setup », celui de Pinia lève une erreur.
export function emptyAllStores() {
  const pinia = getActivePinia();
  if (pinia) getStores(pinia).forEach((store) => store.clearAccountData?.());
  // Les piles de navigation des onglets ne sont pas dans un store
  resetTabs();
}
