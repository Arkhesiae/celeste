import { Temporal } from 'temporal-polyfill';

/**
 * Aides d'affichage du contrôle du temps de travail (calendrier) : ne contient aucune règle, seulement la mise en forme et
 * la sélection des résultats du serveur (`GET /api/user/:id/work-check`, voir backend/services/user/user.workCheck.js).
 *
 * Une « période » (window) est une période de 7 jours glissante : { start, end (jours YYYY-MM-DD), workMinutes,
 * longestRestMinutes, longestRestFrom, longestRestTo (date et heure locales du centre), workOk, restOk }.
 */

/** Minutes → « 7 h 45 », « 8 h », « 35 h » */
export function formatHours(minutes) {
  const total = Math.max(0, Math.round(minutes));
  const hours = Math.floor(total / 60);
  const rest = total % 60;
  return rest ? `${hours} h ${String(rest).padStart(2, '0')}` : `${hours} h`;
}

/** Jour strictement à l'intérieur de la période choisie `{ start, end }` (les deux bornes sont dessinées comme sélectionnées) */
export const isInsidePeriod = (period, day) =>
  Boolean(period?.start && period?.end && day > period.start && day < period.end);

/** La période de 7 jours qui commence à ce jour (undefined si le serveur ne l'a pas renvoyée) */
export const windowStartingAt = (windows, start) => windows.find((window) => window.start === start);

/** `lun. 8 mars` */
export function formatDayShort(day) {
  return Temporal.PlainDate.from(day).toLocaleString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' });
}

/** `8 → 14 mars` (ou `28 févr. → 6 mars` quand le mois change) */
export function formatDayRange(start, end) {
  const a = Temporal.PlainDate.from(start);
  const b = Temporal.PlainDate.from(end);
  const sameMonth = a.year === b.year && a.month === b.month;
  const first = a.toLocaleString('fr-FR', sameMonth ? { day: 'numeric' } : { day: 'numeric', month: 'short' });
  return `${first} → ${b.toLocaleString('fr-FR', { day: 'numeric', month: 'short' })}`;
}
