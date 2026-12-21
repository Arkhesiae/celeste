import { toPlainDate } from './plainDate.js';

/** Jours stockés en chaîne `YYYY-MM-DD` : un jour calendaire, sans heure ni fuseau (les clés se comparent comme les jours) */

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Définition Mongoose d'un champ-jour : `YYYY-MM-DD` ou absent */
export const dayField = { type: String, match: [DAY_RE, 'Jour attendu au format YYYY-MM-DD'] };

/** Date | chaîne ISO | YYYY-MM-DD | PlainDate -> 'YYYY-MM-DD' (jour UTC) ; null si la valeur n'est pas une date */
export const toDay = (value) => toPlainDate(value)?.toString() ?? null;
