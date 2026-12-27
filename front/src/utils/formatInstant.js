import { Temporal } from 'temporal-polyfill';

/**
 * Écrit un instant à l'écran : une date avec une heure, comme une création ou un envoi (`2026-12-28T13:30:00.000Z`), en français et
 * à l'heure de l'appareil. Chaque fonction rend une chaîne vide sans instant. Pour un jour `YYYY-MM-DD` : utils/formatDay.js.
 */
const formatInstantWith = (instant, options) =>
  instant ? Temporal.Instant.from(instant).toLocaleString('fr-FR', options) : '';

/** « 28/12/2026 » */
export const formatInstantDate = (instant) =>
  formatInstantWith(instant, { day: '2-digit', month: '2-digit', year: 'numeric' });

/** « 28/12/2026 14:30 » */
export const formatInstantDateTime = (instant) =>
  formatInstantWith(instant, { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });

/** « 28 déc. » : là où la place manque */
export const formatInstantDayMonth = (instant) => formatInstantWith(instant, { day: '2-digit', month: 'short' });
