// Limites que l'interface répète et que le serveur impose (backend/config/limits.js)

/** Longueur maximale du commentaire d'un jour du calendrier (note du jour, commentaire d'une affectation) */
export const CALENDAR_COMMENT_MAX_LENGTH = 500;

/** Longueur minimale d'un mot de passe (backend/config/auth.js) */
export const MIN_PASSWORD_LENGTH = 8;

/** Points d'une vacation d'un tour de service : valeur par défaut et maximum (backend/config/points.js) */
export const DEFAULT_SHIFT_POINTS = 10;
export const MAX_SHIFT_POINTS = 30;

/** Solde minimal d’un agent (backend/config/points.js) */
export const MIN_POINTS_BALANCE = -40;

/** Au-delà, un compte de service (administrateur créé au démarrage), écarté des statistiques (backend/config/points.js) */
export const UNLIMITED_POINTS_THRESHOLD = Number.MAX_SAFE_INTEGER / 2;
