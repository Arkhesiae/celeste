import { Temporal } from '@js-temporal/polyfill';
import {
    MIN_REST_MINUTES,
    MAX_CONSECUTIVE_WORK_DAYS,
    MIN_REST_AFTER_NIGHT_MINUTES,
    MAX_CONSECUTIVE_NIGHT_CONTROLS,
    MIN_REST_AFTER_TWO_NIGHTS_MINUTES,
} from '../../config/workRules.js';
import { minutesBetween, isNight } from '../demand/compatibility/compatibility.rules.js';

/**
 * Les anomalies d'un planning, une par occurrence : `{ code, days }`, `days` étant les jours en cause (ceux que le calendrier
 * met en évidence). Les codes sont ceux des règles de compatibilité (`compatibility.rules.js`).
 *
 *   code                       une occurrence            jours en cause
 *   insufficientRest           moins de 11 h de repos    les deux vacations qui encadrent le repos
 *   nightControlRestLimit      moins de 12 h après nuit  la nuit et la vacation suivante
 *   restAfterTwoNightsLimit    moins de 48 h après 2     les deux nuits et la vacation suivante
 *   35limit                    une période de 7 jours    les jours travaillés de cette période
 *   48hLimit                   glissante en défaut       (chaque période en défaut compte, même si elles se recouvrent)
 *   consecutiveDaysLimit       plus de 5 jours de suite  toute la série
 *   consecutiveNightLimit      plus de 2 nuits de suite  toute la série
 *
 * (`concurrentShifts`, deux vacations le même jour, est ajouté par `flagConcurrentDays` de user.workCheck.js.)
 */

const dayAfter = (day, count = 1) => Temporal.PlainDate.from(day).add({ days: count }).toString();

/** Les jours de début de ces vacations (données triées), sans doublon */
const datesOf = (shifts) => [...new Set(shifts.map((shift) => shift.date))];

/** Découpe des jours triés, sans doublon, en séries de jours qui se suivent */
const runsOf = (days) => days.reduce((runs, day) => {
    const run = runs.at(-1);
    if (run && dayAfter(run.at(-1)) === day) run.push(day);
    else runs.push([day]);
    return runs;
}, []);

const restIssues = (shifts) => shifts.flatMap((next, index) => {
    const previous = shifts[index - 1];
    if (!previous) return [];
    const minutes = minutesBetween(previous.end, next.start);
    const found = [];
    const add = (code, ...involved) => found.push({ code, days: datesOf(involved) });

    if (minutes < MIN_REST_MINUTES) add('insufficientRest', previous, next);
    if (isNight(previous)) {
        if (minutes < MIN_REST_AFTER_NIGHT_MINUTES) add('nightControlRestLimit', previous, next);
        const before = shifts[index - 2];
        if (isNight(before) && dayAfter(before.date) === previous.date && minutes < MIN_REST_AFTER_TWO_NIGHTS_MINUTES) {
            add('restAfterTwoNightsLimit', before, previous, next);
        }
    }
    return found;
});

const windowIssues = (windows, shifts, code, okField) =>
    windows.filter((window) => !window[okField]).map(({ start, end }) =>
        ({ code, days: datesOf(shifts.filter((shift) => shift.date >= start && shift.date <= end)) }));

const streakIssues = (shifts, maximum, code) =>
    runsOf(datesOf(shifts)).filter((run) => run.length > maximum).map((days) => ({ code, days }));

/**
 * @param {Object} data
 * @param {Array} data.shifts - toutes les vacations travaillées chargées, avec `start` / `end` (withZonedBounds), triées
 * @param {Array} data.windows - les périodes de 7 jours de `analyzeWork`
 * @returns {Array<{ code: string, days: string[] }>}
 */
export const findWorkIssues = ({ shifts, windows }) => [
    ...restIssues(shifts),
    ...windowIssues(windows, shifts, '35limit', 'restOk'),
    ...windowIssues(windows, shifts, '48hLimit', 'workOk'),
    // Toute vacation chargée est travaillée (`toShiftsMap`), affectations comprises
    ...streakIssues(shifts, MAX_CONSECUTIVE_WORK_DAYS, 'consecutiveDaysLimit'),
    ...streakIssues(shifts.filter(isNight), MAX_CONSECUTIVE_NIGHT_CONTROLS, 'consecutiveNightLimit'),
];
