import { computed, ref } from 'vue';

/**
 * Chargement, erreur et réponses en retard, écrits une seule fois pour les stores (et les composables).
 *
 *  - `run(charger, appliquer, cle)` : pour une **lecture**. Seule la réponse du dernier appel d'une même `cle` est appliquée : une
 *    réponse plus ancienne qui arrive après (changement de mois rapide, session terminée) est ignorée. L'erreur remonte à l'appelant.
 *    Deux ressources différentes ne partagent pas la même clé (ni, de préférence, la même instance) : elles s'annuleraient.
 *  - `track(tache)` : pour une **écriture**. Elle compte dans `isPending`, et son résultat n'est jamais abandonné.
 *  - `cancel()` : fin de session, tout ce qui est en vol sera ignoré.
 *
 * Ce n'est pas un cache, et il ne doit pas le devenir : à ce point, une bibliothèque (Pinia Colada) est le meilleur choix.
 */
export function useLatestRequest() {
  const pending = ref(0);
  const error = ref(null);
  const latestByKey = new Map();
  let sequence = 0;

  async function track(task) {
    pending.value++;
    try {
      return await task();
    } finally {
      pending.value--;
    }
  }

  async function run(load, apply, key = '') {
    const id = ++sequence;
    latestByKey.set(key, id);
    const isLatest = () => latestByKey.get(key) === id;
    error.value = null;

    return track(async () => {
      try {
        const data = await load();
        if (isLatest()) apply(data);
        return data;
      } catch (err) {
        if (isLatest()) error.value = err;
        throw err;
      }
    });
  }

  function cancel() {
    latestByKey.clear();
    error.value = null;
  }

  return { run, track, cancel, error, isPending: computed(() => pending.value > 0) };
}
