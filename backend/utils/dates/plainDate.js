import { Temporal } from '@js-temporal/polyfill';
import { toDateKey } from './dateKey.js';
import { DEFAULT_TIME_ZONE } from './constants.js';

/**
 * Jours calendaires : `Temporal.PlainDate` partout dans le code, `Date` uniquement à la frontière Mongo.
 *
 * Un jour (la vacation du 8 novembre) n'a ni heure ni fuseau : il est stocké en chaîne `YYYY-MM-DD` (`dayField`, dates/dayFields.js).
 * Reste une `Date` à minuit UTC : `Team.cycleStartDate`, lue comme son jour UTC.
 *
 * Pour un INSTANT (« maintenant », un horodatage) à placer sur un jour, voir `toCalendarDay` (dates/calendarDay.js),
 * qui prend le fuseau du centre.
 */

/** Date | chaîne ISO | YYYY-MM-DD | PlainDate -> PlainDate (jour calendaire UTC) ; null si la valeur n'est pas une date */
export const toPlainDate = (value) => {
    if (value instanceof Temporal.PlainDate) return value;
    const key = toDateKey(value);
    if (!key) return null;
    try {
        return Temporal.PlainDate.from(key);
    } catch {
        return null;   // forme valide mais jour inexistant (2026-02-30)
    }
};

/** PlainDate -> Date à minuit UTC : pour écrire `Team.cycleStartDate`, nulle part ailleurs */
// TEMPORARY(day-fields): a supprimer avec Team.cycleStartDate (quand tous les centres ont une ancre et leurs equipes un decalage).
export const toMongoDate = (plainDate) => new Date(`${plainDate.toString()}T00:00:00Z`);

/** Nombre de jours calendaires entre deux dates (a -> b) ; négatif si b précède a */
export const daysBetween = (a, b) => toPlainDate(a).until(toPlainDate(b), { largestUnit: 'days' }).days;

/** Jours YYYY-MM-DD de `from` à `to` inclus (tableau vide si `to` précède `from`) */
export const eachDay = (from, to) => {
    const days = [];
    for (let day = toPlainDate(from), last = toPlainDate(to); Temporal.PlainDate.compare(day, last) <= 0; day = day.add({ days: 1 })) {
        days.push(day.toString());
    }
    return days;
};

/** Le jour courant dans le fuseau d'un centre */
export const todayIn = (timeZone = DEFAULT_TIME_ZONE) => Temporal.Now.plainDateISO(timeZone);
