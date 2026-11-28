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

/** Points d'une vacation : `floor(durée en heures × SHIFT_POINTS_PER_HOUR) + SHIFT_BASE_POINTS` */
export const SHIFT_POINTS_PER_HOUR = 1;
export const SHIFT_BASE_POINTS = 2;
