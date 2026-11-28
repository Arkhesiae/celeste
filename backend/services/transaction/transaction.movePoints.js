import User from '../../models/User.js';
import { MIN_POINTS_BALANCE } from '../../config/points.js';
import { AppError } from '../../error/AppError.js';

/**
 * **La** seule façon de faire passer des points d'un compte à un autre. La base ajoute et retire (`$inc`) : on n'enregistre
 * jamais un solde calculé à partir d'une lecture, qu'un autre transfert a pu rendre fausse. Le contrôle du solde minimum et le
 * débit sont une seule écriture. Toujours dans une transaction (`inTransaction`) : si le crédit échoue, le débit est annulé.
 *
 * @param {{ senderId: string|ObjectId, receiverId: string|ObjectId, amount: number }} movement
 * @param {{ session: ClientSession }} opts
 * @throws {AppError} `INSUFFICIENT_BALANCE` (400) ou `USER_NOT_FOUND` (404)
 */
export const movePoints = async ({ senderId, receiverId, amount }, { session }) => {
    if (!session) throw new Error('movePoints doit être appelé dans une transaction');
    const missingUser = () => new AppError('Utilisateur non trouvé', 404, 'USER_NOT_FOUND');

    const debit = await User.updateOne(
        { _id: senderId, points: { $gte: MIN_POINTS_BALANCE + amount } },
        { $inc: { points: -amount } },
        { session },
    );
    if (!debit.matchedCount) {
        if (!await User.exists({ _id: senderId }).session(session)) throw missingUser();
        throw new AppError('Solde insuffisant', 400, 'INSUFFICIENT_BALANCE');
    }

    const credit = await User.updateOne({ _id: receiverId }, { $inc: { points: amount } }, { session });
    if (!credit.matchedCount) throw missingUser();
};
