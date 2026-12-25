import { Temporal } from 'temporal-polyfill';
import { toDateKey } from './dateKey.js';

/**
 * Jours reçus de l'API : des clés `YYYY-MM-DD`, qui se comparent entre elles, jamais des `Date` ni des chaînes ISO.
 */

/** Fuseau d'un centre tant qu'il n'est pas connu (comme `DEFAULT_TIME_ZONE` du backend) */
export const DEFAULT_TIME_ZONE = 'Europe/Paris';

/** Jour de la vacation proposée par une demande */
export const posterDay = (demand) => demand?.posterShift?.day ?? null;

/** Bornes d'une occurrence d'équipe : { from, to }, `to` nul = équipe permanente */
export const occurrenceDays = (occurrence) => ({
  from: occurrence?.fromDay ?? null,
  to: occurrence?.toDay ?? null,
});

/** Clé du jour courant (UTC, comme les jours stockés) */
export const todayKey = () => toDateKey(new Date());

/**
 * Affiche un jour (clé, ISO ou Date) sans passer par le fuseau du navigateur : un `new Date('2026-11-10')` s'affiche
 * le 9 dans un navigateur à l'ouest de l'UTC, un `PlainDate` jamais. Chaîne vide si la valeur n'est pas une date.
 */
export const formatDay = (value, options = { day: 'numeric', month: 'long', year: 'numeric' }, locale = 'fr-FR') => {
  const key = toDateKey(value);
  return key ? Temporal.PlainDate.from(key).toLocaleString(locale, options) : '';
};
