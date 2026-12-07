/**
 * Les anomalies du planning telles que le calendrier les montre. Les règles et les jours en cause viennent du serveur
 * (`issues` de `GET /api/user/:id/work-check`, backend/services/user/user.workIssues.js) ; ici seulement leur présentation.
 * L'ordre de cette liste est celui des tuiles. `highlighted` : ce que désignent les jours mis en évidence.
 */
export const ISSUE_TYPES = [
  {
    code: 'concurrentShifts',
    label: 'Deux vacations le même jour',
    icon: 'mdi-layers-triple-outline',
    highlighted: 'Les jours qui portent deux vacations.',
  },
  {
    code: 'insufficientRest',
    label: 'Repos de moins de 11 h',
    icon: 'mdi-sleep-off',
    highlighted: 'Les deux vacations qui encadrent chaque repos trop court.',
  },
  {
    code: 'nightControlRestLimit',
    label: 'Moins de 12 h après une nuit',
    icon: 'mdi-weather-night',
    highlighted: 'Chaque nuit et la vacation qui la suit de trop près.',
  },
  {
    code: 'restAfterTwoNightsLimit',
    label: 'Moins de 48 h après deux nuits',
    icon: 'mdi-bed-clock',
    highlighted: 'Les deux nuits et la vacation qui les suit de trop près.',
  },
  {
    code: 'consecutiveNightLimit',
    label: 'Plus de 2 nuits de suite',
    icon: 'mdi-moon-waning-crescent',
    highlighted: 'Toutes les nuits de chaque série.',
  },
  {
    code: '35limit',
    label: 'Sans repos de 35 h sur 7 jours',
    icon: 'mdi-calendar-alert',
    highlighted: 'Les jours travaillés des périodes de 7 jours sans repos de 35 h.',
  },
  {
    code: '48hLimit',
    label: 'Plus de 48 h sur 7 jours',
    icon: 'mdi-clock-alert-outline',
    highlighted: 'Les jours travaillés des périodes de 7 jours qui dépassent 48 h.',
  },
  {
    code: 'consecutiveDaysLimit',
    label: 'Plus de 5 jours de suite',
    icon: 'mdi-briefcase-clock-outline',
    highlighted: 'Tous les jours de chaque série.',
  },
];

/**
 * Les anomalies d'un mois, par type : une occurrence compte pour le mois dès qu'un de ses jours y tombe. `days` : tous les jours
 * de ces occurrences, y compris ceux qui débordent sur un mois voisin.
 *
 * @param {Array<{ code: string, days: string[] }>} issues
 * @param {string} month - `YYYY-MM`
 * @returns {Array} les types présents ce mois-là, avec `count` et `days`
 */
export function issuesOfMonth(issues, month) {
  const inMonth = issues.filter((issue) => issue.days.some((day) => day.startsWith(month)));
  return ISSUE_TYPES.map((type) => {
    const found = inMonth.filter((issue) => issue.code === type.code);
    return { ...type, count: found.length, days: [...new Set(found.flatMap((issue) => issue.days))] };
  }).filter((type) => type.count);
}
