/**
 * Les jours du front. Un jour est toujours une clé `YYYY-MM-DD` (« jour » dans les commentaires, `day` ou `dayKey` dans le code) :
 * l'API, les sélecteurs de date de Vuetify (`StringDateAdapter`, plugins/vuetify.js) et les champs `type="date"` rendent cette forme.
 *  - deux jours se comparent comme du texte : `===`, `<`, `localeCompare` ;
 *  - un calcul (ajouter des jours, compter un écart) passe par `Temporal.PlainDate.from(jour)` ;
 *  - aujourd'hui : `todayInCenter()` (queries/centers.js) ; écrire un jour à l'écran : utils/formatDay.js ;
 *  - une date avec une heure (création, envoi) est un instant, pas un jour : utils/formatInstant.js.
 */

/** Fuseau d'un centre tant qu'il n'est pas connu (comme `DEFAULT_TIME_ZONE` du backend) */
export const DEFAULT_TIME_ZONE = 'Europe/Paris';

/**
 * Extrait le jour d'une chaîne ISO à minuit UTC (`2026-12-28T00:00:00.000Z`, comme `Team.cycleStartDate`) ou d'un
 * `Temporal.PlainDate`. Un jour reste tel quel ; `null` si la valeur n'en contient pas.
 */
export const toDayKey = (value) => /^\d{4}-\d{2}-\d{2}/.exec(value ?? '')?.[0] ?? null;

/** Le jour de la vacation que l'auteur d'une demande propose ; `null` s'il manque */
export const demandDay = (demand) => demand?.posterShift?.day ?? null;

/** Premier et dernier jour (inclus) d'une affectation à une équipe : `{ from, to }` ; `to` est `null` pour une équipe permanente */
export const teamOccurrenceDays = (occurrence) => ({
  from: occurrence?.fromDay ?? null,
  to: occurrence?.toDay ?? null,
});
