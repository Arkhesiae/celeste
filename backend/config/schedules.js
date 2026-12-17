/**
 * Tâches planifiées (node-cron) et rappels.
 */

/** Expressions cron des jobs (`jobs/`) */
export const REMINDER_CRON = '5 * * * *';          // toutes les heures, à la minute 5
export const DEMAND_JOB_CRON = '*/30 * * * *';    // toutes les 30 minutes : demandes passées / terminées
export const TRANSACTION_JOB_CRON = '*/30 * * * *'; // toutes les 30 minutes : transferts de points différés

/** Heure locale (du centre) à partir de laquelle on envoie le rappel de la veille d'un remplacement, si REMINDER_HOUR n'est pas défini */
export const DEFAULT_REMINDER_HOUR = 18;

/** Envoi des mails « nouvelle demande » différés (`services/demand/demand.mailWaves.js`) : toutes les 5 minutes */
export const DEMAND_MAIL_CRON = '*/5 * * * *';
