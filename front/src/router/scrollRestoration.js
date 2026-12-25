// Défilement : les quatre onglets du bas (accueil, planning, demandes, centre) retrouvent leur position, tout le reste s'ouvre en haut.
//
// Le plugin expérimental de vue-router n'agit que pour les composants qui appellent `useScrollRestoration()` (il met `history.scrollRestoration`
// à `manual` et il n'y a plus de `scrollBehavior` : une page sans appel garderait le défilement de la précédente). Deux niveaux d'appel :
// - les layouts : le cas général, pour toute page ;
// - la page des demandes : son appel l'emporte sur celui du layout (même clé, le plus imbriqué gagne).
// La coque des onglets (`LayoutShell`) appelle en mode manuel et rétablit la position à l'entrée de la nouvelle page : avant, la page
// précédente est encore là et coupe la position à sa hauteur.
// La décision est dans `restore`, selon `meta.tab` : un onglet reprend sa position sauvegardée, toute autre page repart du haut (ou de son ancre `#`).
import { SCROLL_RESTORATION_CAPTURE_DEFAULT, SCROLL_RESTORATION_RESTORE_DEFAULT } from 'vue-router/experimental';

const isMainTab = (route) => route.matched.some((record) => record.meta.tab);

// À passer à `app.use(ScrollRestoration, ...)`, avant le routeur
export const scrollRestorationOptions = (router) => ({
  router,
  capture: SCROLL_RESTORATION_CAPTURE_DEFAULT,
  // Une position par page, commune à toutes ses visites : par défaut chaque visite a la sienne, et un onglet rouvert par son bouton (une
  // nouvelle visite) repartirait du haut
  key: (to) => to.path + to.hash,
  // Sans position (`null`), la fonction par défaut remonte en haut
  restore: (saved, context) => SCROLL_RESTORATION_RESTORE_DEFAULT(isMainTab(context.to) ? saved : null, context),
});
