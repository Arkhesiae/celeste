// Les règles communes des données du serveur (Pinia Colada). Un fichier par domaine dans ce dossier :
//  - les lectures : des options (`defineQueryOptions`) et un composable `useX()` ; `defineQuery` quand de nombreux composants se
//    partagent la même lecture. Aucune n'est consommée dans un store Pinia ;
//  - les écritures : `useXActions()`, faites avec `useWrite`, qui périme les lectures concernées ;
//  - une lecture qui dépend du compte n'est active (`enabled`) que lorsqu'il est connu ;
//  - la clé contient tout ce dont la lecture dépend. Sa racine vient de `KEYS` ; `public` survit à la fin de session.
import { computed } from 'vue';
import { useMutation, useQueryCache } from '@pinia/colada';

export const KEYS = {
  centers: ['public', 'centers'],
  centerAdmin: ['centers'],
  rotations: ['rotations'],
  users: ['users'],
  teams: ['teams'],
  planning: ['planning'],
  demands: ['demands'],
  points: ['points'],
  stats: ['stats'],
  tickets: ['tickets'],
  banners: ['banners'],
  transfers: ['transfers'],
  rules: ['rules'],
  onboarding: ['onboarding'],
};

/** Ce que périme un changement de planning (demande, modification, tour de service) */
export const PLANNING_CHANGE = [KEYS.planning, KEYS.demands, KEYS.stats, KEYS.onboarding];
/**
 * Ce que périme une modification du calendrier (modification, affectation, note) : le planning, qui est à l'écran, est relu avant
 * que l'appelant reprenne ; les demandes (leur compatibilité dépend du planning) et le parcours XP le sont ensuite, en arrière-plan.
 * Les statistiques n'en dépendent pas : elles ne lisent que les demandes.
 */
export const CALENDAR_CHANGE = { stale: [KEYS.planning], background: [KEYS.demands, KEYS.onboarding] };

/** Ce que périme un changement sur les personnes ou leurs équipes */
export const PEOPLE_CHANGE = [...PLANNING_CHANGE, KEYS.users, KEYS.teams, KEYS.transfers, KEYS.centerAdmin];

/**
 * Une écriture (`useMutation`). Dès qu'elle est finie, réussie ou non, les lectures `stale` sont périmées : celles à l'écran sont
 * relues avant que l'appelant reprenne, les autres au prochain affichage. Une relecture ratée ne fait pas échouer une écriture
 * faite ; un échec de l'écriture, lui, remonte à l'appelant.
 * `stale` est une liste de clés, ou `{ stale, background }` : les clés de `background` sont aussi périmées, mais leur relecture
 * n'est pas attendue (une relecture ratée y est seulement journalisée).
 * À appeler dans le `setup` d'un composant ou d'un composable.
 */
export function useWrite(write, changes) {
  const { stale, background = [] } = Array.isArray(changes) ? { stale: changes } : changes;
  const queryCache = useQueryCache();
  const { mutateAsync } = useMutation({
    mutation: (args) => write(...args),
    onSettled: () => {
      const reread = (keys) => keys.map((key) => queryCache.invalidateQueries({ key }));
      const logged = (error) => console.error('Erreur lors de la relecture après une écriture :', error);
      Promise.all(reread(background)).catch(logged);
      return Promise.all(reread(stale)).catch(logged);
    },
  });
  return (...args) => mutateAsync(args);
}

/** La liste lue par une requête ; vide tant qu'elle n'est pas là */
export const listOf = (query) => computed(() => query.data.value ?? []);

/** Vrai pendant la première lecture seulement, pas pendant les relectures (ni sans rien à lire) */
export const firstLoad = (query) => computed(() => query.isPending.value && query.isLoading.value);
