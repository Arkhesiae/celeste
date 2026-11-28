import User from '../../models/User.js';
import PointTransfer from '../../models/PointTransfer.js';
import { AppError } from '../../error/AppError.js';
import { inTransaction } from '../../utils/mongo.js';
import { movePoints } from '../transaction/transaction.movePoints.js';
import { notifyPointTransferCompleted } from '../email/email.pointTransfer.js';
import { isActiveAccount } from '../../utils/accounts.js';

/**
 * Points d'un utilisateur : solde, transfert à un collègue (immédiat), historique.
 */

export async function getPoints (userId) {
    const user = await User.findById(userId);
    if (!user) {
        throw new AppError('User not found.', 404);
    }
    return user.points;
}

/**
 * Transfère des points à un collègue, immédiatement : le solde de l'expéditeur ne peut pas descendre sous MIN_POINTS_BALANCE.
 * (Les seuls transferts différés sont ceux des demandes, créés à leur acceptation.)
 * @returns {Promise<{ message: string, transaction: Object }>}
 */
export async function transferPoints ({ fromUserId, toUserId, amount, description }) {
    if (!toUserId || !amount || amount <= 0) {
        throw new AppError('Paramètres invalides', 400);
    }

    if (fromUserId === toUserId) {
        throw new AppError('Vous ne pouvez pas vous transférer des points à vous-même', 400);
    }

    const sender = await User.findById(fromUserId);
    const receiver = await User.findById(toUserId);

    if (!sender || !receiver) {
        throw new AppError('Utilisateur non trouvé', 404);
    }

    if (!isActiveAccount(receiver)) {
        throw new AppError('Le compte du destinataire est désactivé', 400);
    }

    const amountInt = parseInt(amount);
    if (!(amountInt > 0)) {
        throw new AppError('Paramètres invalides', 400);
    }

    // Les deux soldes (le minimum est contrôlé au débit) et la ligne d'historique, ensemble ou pas du tout
    const transaction = await inTransaction(async (session) => {
        await movePoints({ senderId: fromUserId, receiverId: toUserId, amount: amountInt }, { session });
        const record = new PointTransfer({
            sender: fromUserId,
            receiver: toUserId,
            amount: amountInt,
            type: 'transfer',
            description,
            status: 'completed',
            effectiveDate: new Date()
        });
        await record.save({ session });
        return record;
    });

    // Les soldes sont à jour : le receveur est prévenu (ne lève jamais, pas attendu)
    notifyPointTransferCompleted(transaction._id);

    return { message: 'Transfert effectué avec succès', transaction };
}

/** Derniers transferts d'un utilisateur (envoyés ou reçus), les plus récents d'abord */
export function getTransferHistory (userId, limit = 10) {
    return PointTransfer.find({
        $or: [
            { sender: userId },
            { receiver: userId }
        ]
    })
        .sort({ createdAt: -1 })
        .limit(limit)
        .populate('sender', 'name lastName _id')
        .populate('receiver', 'name lastName _id');
}
