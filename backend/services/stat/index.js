/**
 * Point d'entrée du domaine « stat » pour le code extérieur à `services/` (contrôleurs, jobs, serveur, scripts).
 * À l'intérieur de `services/`, on importe le fichier voulu directement (pas de barrel : il créerait des cycles).
 */
export * from './stat.center.js';
export * from './stat.user.js';
