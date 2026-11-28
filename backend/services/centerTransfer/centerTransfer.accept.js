import User from '../../models/User.js';
import { AppError } from '../../error/AppError.js';
import { findOrThrow, inTransaction } from '../../utils/mongo.js';
import { sameId } from '../../utils/ids.js';
import { findLiveCenter } from '../center/center.find.js';
import { leaveCenter, notifyLeftCenter } from '../user/user.leaveCenter.js';
import { notifyCenterTransferAccepted } from '../email/email.centerTransfer.js';

/**
 * Acceptation d'une mutation par l'administrateur du centre d'arrivée (ou l'administrateur principal). Dans une seule transaction,
 * l'utilisateur quitte son centre selon la règle commune (`leaveCenter`, services/user/user.leaveCenter.js) et ses points sont
 * remis à zéro, ce qui est propre à la mutation.
 * Le jeton de l'utilisateur porte l'ancien centre jusqu'à son prochain renouvellement (15 min par défaut).
 *
 * @param {string} userId - l'utilisateur qui change de centre
 * @param {{ userId: string, adminType: string, centerId?: string }} caller - l'administrateur qui accepte
 */
export async function acceptCenterTransfer (userId, caller) {
    const user = await findOrThrow(User, userId, { message: 'Utilisateur non trouvé', select: 'centerId pendingCenterTransfer' });
    const pending = user.pendingCenterTransfer;
    if (!pending) throw new AppError('Aucune demande de mutation en cours pour cet utilisateur', 404);

    if (caller.adminType !== 'master' && !sameId(caller.centerId, pending.toCenterId)) {
        throw new AppError("Seul l'administrateur du centre d'arrivée peut accepter cette mutation", 403);
    }

    const done = await inTransaction(async (session) => {
        const current = await findOrThrow(User, userId, { message: 'Utilisateur non trouvé', session });
        if (!current.pendingCenterTransfer) throw new AppError('Aucune demande de mutation en cours pour cet utilisateur', 404);

        const { toCenterId } = current.pendingCenterTransfer;
        await findLiveCenter(toCenterId, { session, message: 'Centre de destination introuvable' });

        // Propre à la mutation : les points repartent de zéro. Le reste est la règle commune à tout départ d'un centre
        current.points = 0;
        return leaveCenter(current, { toCenterId, session });
    });

    // Après le commit uniquement : les tiers touchés (contreparties, demandes en cascade, transferts) sont prévenus par email
    await notifyLeftCenter(done, { actorId: caller.userId });

    // L'utilisateur lui-même : sa mutation est faite (`user` a été lu avant le changement : il porte encore l'ancien centre)
    await notifyCenterTransferAccepted(userId, user.centerId);

    return { cancelled: done.cancelled.length, withdrawn: done.withdrawn.length };
}
