import PointTransfer from '../../models/PointTransfer.js';

/**
 * Les transferts de points différés « manuels » : saisis par un utilisateur, sans demande. Quand un compte change de situation
 * (mutation, désactivation, suppression) ils n'ont plus lieu d'être. Ceux qui sont liés à une demande suivent la demande : annulés
 * avec elle (demand.pendingTransactions.js), exécutés si le travail a été fait.
 * C'est l'absence de demande qui les désigne, pas `type` : à la saisie, le type est choisi par le client.
 */
export const manualPendingTransfersFilter = (userId) =>
    ({ status: 'pending', request: null, $or: [{ sender: userId }, { receiver: userId }] });

/** Annule ceux d'un utilisateur, envoyés ou reçus ; renvoie leurs identifiants, pour prévenir après la validation */
export async function cancelManualPendingTransfers (userId, { session } = {}) {
    const ids = (await PointTransfer.find(manualPendingTransfersFilter(userId), '_id', { session })).map((transfer) => transfer._id);
    await PointTransfer.updateMany({ _id: { $in: ids } }, { $set: { status: 'cancelled' } }, { session });
    return ids;
}
