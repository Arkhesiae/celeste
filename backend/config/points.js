/**
 * Règles de points (échanges de vacations et transferts entre agents).
 */

/** Solde minimal d'un agent : en dessous, il ne peut plus poster de demande, transférer des points ni voir un transfert différé s'exécuter */
export const MIN_POINTS_BALANCE = -40;

/**
 * Au-delà de ce total de points, accepter une demande qui en rapporte demande une confirmation (remplacement comme permutation) :
 * un avertissement, pas un refus (demand.acceptCheck.js)
 */
export const ACCEPT_POINTS_WARNING_THRESHOLD = 60;

/** Points d'une vacation, choisis à la configuration du tour de service (front : `config/limits.js`) */
export const DEFAULT_SHIFT_POINTS = 10;
export const MAX_SHIFT_POINTS = 30;
