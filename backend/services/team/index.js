/**
 * Point d'entrée du domaine « team » pour le code extérieur à `services/` (contrôleurs, jobs, serveur, scripts).
 * À l'intérieur de `services/`, on importe le fichier voulu directement (pas de barrel : il créerait des cycles).
 */
export * from './team.atDay.js';
export * from './team.cyclePosition.js';
export * from './team.cycleIndex.js';
export * from './team.delete.js';
export * from './team.find.js';
export * from './team.grid.js';
export * from './team.serviceBoard.js';
export * from './team.segments.js';
export * from './team.staffing.js';
export * from './team.membership.js';
