import { Temporal } from 'temporal-polyfill';
import { toDayKey } from './dayKey.js';

/**
 * Écrit un jour (`YYYY-MM-DD`) à l'écran, en français. Un jour n'a pas de fuseau : il s'affiche pareil sur tous les appareils.
 * Chaque fonction rend une chaîne vide sans jour. Pour une date avec une heure : utils/formatInstant.js.
 */

/** Avec les options de `Intl.DateTimeFormat`, pour une partie du jour : le mois seul, le jour de la semaine... */
export const formatDayWith = (day, options) => {
  const key = toDayKey(day);
  return key ? Temporal.PlainDate.from(key).toLocaleString('fr-FR', options) : '';
};

/** « 28 décembre 2026 » : dans une phrase */
export const formatDayLong = (day) => formatDayWith(day, { day: 'numeric', month: 'long', year: 'numeric' });

/** « 28 déc. 2026 » : sur une carte, un panneau, un tableau ou une frise */
export const formatDayShort = (day) => formatDayWith(day, { day: 'numeric', month: 'short', year: 'numeric' });

/** « 8 → 14 mars », ou « 28 févr. → 6 mars » quand le mois change : une période courte, sans l'année */
export const formatDayRange = (firstDay, lastDay) => {
  const sameMonth = firstDay.slice(0, 7) === lastDay.slice(0, 7);
  const first = formatDayWith(firstDay, sameMonth ? { day: 'numeric' } : { day: 'numeric', month: 'short' });
  return `${first} → ${formatDayWith(lastDay, { day: 'numeric', month: 'short' })}`;
};
