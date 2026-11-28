/**
 * L'icône d'un avertissement d'acceptation (`warnings[].code` renvoyé par POST /demand/:id/accept et /swap) : celle du repos pour
 * les règles de repos et de travail, la même que sur le calendrier ; une icône générique pour tout le reste.
 */

/** Les codes des règles de repos et de travail (backend : WORK_RULE_MESSAGES de services/demand/demand.acceptCheck.js) */
const REST_AND_WORK_RULES = new Set([
  'insufficientRest',
  '35limit',
  '48hLimit',
  'consecutiveDaysLimit',
  'nightControlRestLimit',
  'consecutiveNightLimit',
  'restAfterTwoNightsLimit',
]);

export const acceptanceWarningIcon = (code) =>
  REST_AND_WORK_RULES.has(code) ? 'mdi-sleep-off' : 'mdi-alert-circle-outline';
