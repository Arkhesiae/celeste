import { getActivePinia, getStores } from 'pinia';
import { useQueryCache } from '@pinia/colada';
import { resetTabs } from '@/router/tabMemory.js';

// Fin de session : chaque store déjà créé qui garde des données d'un compte les vide par sa fonction `clearAccountData`. Un store ajouté
// plus tard est vidé sans rien changer ici, à condition d'exposer cette fonction ; `dialog` n'en a pas, exprès (la fenêtre qui explique
// la déconnexion doit rester ouverte). `getStores` est l'API publique de Pinia (elle remplace la table interne `pinia._s`).
// On n'appelle pas `$reset` : dans un store écrit en « setup », celui de Pinia lève une erreur.
// Le cache de requêtes (Pinia Colada) : tout ce qui n'est pas `public` est remis à zéro et les lectures en cours sont abandonnées.
// Les entrées sont vidées sur place et non retirées : une requête partagée pourrait garder une entrée retirée, avec les données
// du compte précédent.
function emptyQueryCache(pinia) {
  const cache = useQueryCache(pinia);
  for (const entry of cache.getEntries({ predicate: ({ key }) => key[0] !== 'public' })) {
    cache.cancel(entry);
    cache.setEntryState(entry, { status: 'pending', data: undefined, error: null });
    entry.placeholderData = null; // la période précédente, gardée à l'écran pendant une lecture
    entry.when = 0; // périmée : le compte suivant la relit
  }
}

export function emptyAllStores() {
  const pinia = getActivePinia();
  if (pinia) {
    getStores(pinia).forEach((store) => store.clearAccountData?.());
    emptyQueryCache(pinia);
  }
  // Les piles de navigation des onglets ne sont pas dans un store
  resetTabs();
}
