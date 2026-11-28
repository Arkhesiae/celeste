/**
 * Qu'est-ce qu'un compte actif : la règle est écrite ici et nulle part ailleurs. Un compte est actif tant qu'il n'est pas
 * explicitement désactivé : les anciens comptes n'ont pas le champ `isActive` (ne jamais écrire `isActive: true`, qui les écarte).
 */
import { UNLIMITED_POINTS_THRESHOLD } from '../config/points.js';

/** Filtre Mongo des comptes actifs, à étaler dans une requête : `User.find({ centerId, ...activeAccount() })` */
export const activeAccount = () => ({ isActive: { $ne: false } });

/** La même règle sur un compte déjà lu (`isActive` doit faire partie des champs lus) ; un compte introuvable n'est pas actif */
export const isActiveAccount = (user) => Boolean(user) && user.isActive !== false;

/**
 * Filtre Mongo qui écarte des statistiques les comptes de service (les administrateurs créés au démarrage, au solde illimité) : à étaler
 * dans toute requête qui compte des personnes ou des points. `$not` garde les anciens comptes sans le champ `points`.
 */
export const personAccount = () => ({ points: { $not: { $gte: UNLIMITED_POINTS_THRESHOLD } } });
