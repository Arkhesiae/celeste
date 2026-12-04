/**
 * Point d'entrée du domaine « onboarding » pour le code extérieur à `services/` (contrôleurs, jobs, serveur, scripts).
 * À l'intérieur de `services/`, on importe le fichier voulu directement (pas de barrel : il créerait des cycles).
 */
export * from './onboarding.progress.js';
export * from './onboarding.statistics.js';
