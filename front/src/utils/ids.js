/**
 * Les identifiants du serveur arrivent sous trois formes selon la lecture : la chaîne, l'objet peuplé (`{ _id, ... }`) ou rien. Ces deux
 * fonctions sont la seule façon de les lire et de les comparer (jamais `===`, `.toString() ===` ni `(v._id || v)?.toString?.()` écrits à la main),
 * comme `utils/ids.js` du backend.
 */

/** L'identifiant en chaîne d'une valeur (chaîne, `{ _id }`), ou null */
export function idOf(value) {
  if (value == null) return null;
  if (typeof value === 'object' && value._id != null) return String(value._id);
  return String(value);
}

/** Deux identifiants désignent la même chose ; faux si l'un des deux manque */
export function sameId(a, b) {
  const first = idOf(a);
  const second = idOf(b);
  return Boolean(first && second && first === second);
}
