import PointTransfer from '../../models/PointTransfer.js';
import { findOrThrow, inTransaction } from '../../utils/mongo.js';
import { movePoints } from './transaction.movePoints.js';
import Demand from '../../models/Demand.js';
import { AppError } from '../../error/AppError.js';
import { notifyPointTransferCompleted, notifyPointTransferCancelled } from '../email/email.pointTransfer.js';
/**
 * Crée une transaction différée
 * @param {Object} transactionData - Données de la transaction
 * @param {Object} [opts]
 * @param {ClientSession} [opts.session] - la transaction de l'appelant : le transfert est annulé avec elle
 * @returns {Promise<Object>} La transaction créée
 */
const createScheduledTransaction = async (transactionData, { session } = {}) => {
    const transaction = new PointTransfer({
        ...transactionData,
        status: 'pending',
        effectiveDate: new Date(transactionData.scheduledDate)
    });
    await transaction.save({ session });
    return transaction;
};

/** Annule un transfert encore en attente et prévient les deux ; sans effet (ni mail) s'il a été traité entre-temps */
const cancelPendingTransfer = async (transferId, reason) => {
    const { modifiedCount } = await PointTransfer.updateOne({ _id: transferId, status: 'pending' }, { status: 'cancelled' });
    if (modifiedCount) await notifyPointTransferCancelled(transferId, reason);
};

/**
 * Exécute un transfert s'il attend encore, soldes et statut ensemble dans une transaction : deux passages simultanés ne
 * l'exécutent qu'une fois. Dit si c'est ce passage qui l'a exécuté.
 */
const executeIfPending = (transfer) => inTransaction(async (session) => {
    const claimed = await PointTransfer.updateOne({ _id: transfer._id, status: 'pending' }, { status: 'completed' }, { session });
    if (!claimed.modifiedCount) return false;
    await movePoints({ senderId: transfer.sender, receiverId: transfer.receiver, amount: transfer.amount }, { session });
    return true;
});

/**
 * Règle un transfert arrivé à échéance (exécuté ou annulé) et envoie ses mails, qui ne lèvent jamais.
 * Une panne (base, réseau) est levée : le transfert reste en attente.
 */
const settleTransfer = async (transfer) => {
    // Un transfert lié à une demande ne s'exécute que si elle est toujours acceptée ou terminée
    if (transfer.request && !await Demand.exists({ _id: transfer.request, status: { $in: ['accepted', 'completed'] } })) {
        return cancelPendingTransfer(transfer._id, 'demandNoLongerAccepted');
    }
    try {
        if (await executeIfPending(transfer)) await notifyPointTransferCompleted(transfer._id);
    } catch (error) {
        if (error.code === 'INSUFFICIENT_BALANCE') return cancelPendingTransfer(transfer._id, 'insufficientBalance');
        if (error.code === 'USER_NOT_FOUND') return cancelPendingTransfer(transfer._id, 'error');
        throw error;
    }
};

/**
 * Exécute les transactions dont la date d'effectivité est atteinte
 * @returns {Promise<number>} le nombre de transferts arrivés à échéance
 */
const processPendingTransactions = async () => {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const pendingTransactions = await PointTransfer.find({
        status: 'pending',
        effectiveDate: { $lt: startOfToday }
    });

    // L'un après l'autre : le solde minimum de chacun tient compte de ceux qui précèdent
    for (const transfer of pendingTransactions) {
        try {
            await settleTransfer(transfer);
        } catch (error) {
            console.error(`Erreur lors du traitement de la transaction ${transfer._id} (elle reste en attente) :`, error);
        }
    }
    return pendingTransactions.length;
};

/**
 * Annule une transaction différée
 * @param {string} transactionId - ID de la transaction
 * @returns {Promise<Object>} La transaction annulée
 */
const cancelScheduledTransaction = async (transactionId, { session }) => {
    const transaction = await findOrThrow(PointTransfer, transactionId, { message: 'Transaction non trouvée', session });
    if (transaction.status !== 'pending') {
        throw new AppError('Seules les transactions en attente peuvent être annulées', 400);
    }

    transaction.status = 'cancelled';
    await transaction.save({ session });
    return transaction;
};

export { createScheduledTransaction, processPendingTransactions, cancelScheduledTransaction }; 