/**
 * Qu'est-ce qu'un compte actif : la règle est écrite ici et nulle part ailleurs. Un compte est actif tant qu'il n'est pas
 * explicitement désactivé : les anciens comptes n'ont pas le champ `isActive` (ne jamais écrire `isActive: true`, qui les écarte).
 */

/** Filtre Mongo des comptes actifs, à étaler dans une requête : `User.find({ centerId, ...activeAccount() })` */
export const activeAccount = () => ({ isActive: { $ne: false } });

/** La même règle sur un compte déjà lu (`isActive` doit faire partie des champs lus) ; un compte introuvable n'est pas actif */
export const isActiveAccount = (user) => Boolean(user) && user.isActive !== false;
