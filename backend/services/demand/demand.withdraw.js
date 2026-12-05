import User from '../../models/User.js';
import { posterDayOf } from '../../utils/dates/dayAccess.js';
import { inTransaction } from '../../utils/mongo.js';
import { computeUserShifts } from '../planning/planning.userShifts.js';
import { sendWithdrawalEmail } from '../email/demand/demand.emails.js';
import { notifyDemandChanges } from '../email/demand/demand.changeNotifications.js';
import { categorizeDemands } from './demand.list.js';
import { AppError } from '../../error/AppError.js';
import { withdrawFromDemandWithSession } from './demand.cascade.js';
import { assertDemandNotPast } from './demand.past.js';
import Demand from '../../models/Demand.js';


/**
 * Annule l'acceptation d'une demande
 * @param {string} demandId - ID de la demande
 * @param {string} userId - ID de l'utilisateur qui annule l'acceptation
 * @returns {Promise<Object>} Demande avec acceptation annulée
 */
export async function withdrawFromDemand (demandId, userId) {
    let updatedDemand, cancelledDemands;
    try {
        ({ updatedDemand, cancelledDemands } = await inTransaction(async (session) => {
            const demand = await Demand.findById(demandId).session(session);
            if (demand) await assertDemandNotPast(demand);   // introuvable : le désistement répond lui-même
            const result = await withdrawFromDemandWithSession(demandId, userId, { session });
            await Demand.updateOne({ _id: demandId }, { $addToSet: { withdrawnBy: userId } }, { session });
            return result;
        }));
    } catch (err) {
        if (err instanceof AppError) throw err;
        throw new AppError("Erreur lors du désistement", 500);
    }

    // Les demandes qui dépendaient de celle-ci sont annulées avec elle : leurs auteurs et accepteurs sont prévenus, comme pour une
    // annulation (ne lève jamais, pas attendu)
    notifyDemandChanges({ cancelledIds: cancelledDemands.map((cancelled) => cancelled._id), actorId: userId });

    const [shiftsResult, categorizedResult, accepterResult] = await Promise.allSettled([
        computeUserShifts([posterDayOf(updatedDemand)], userId),
        categorizeDemands([updatedDemand], userId),
        User.findById(userId).select('name lastName email personalData.phoneNumber'),
    ]);

    if (shiftsResult.status === 'rejected') {
        throw new AppError('Erreur lors du calcul du shift', 500);
    }

    if (accepterResult.status === 'rejected') {
        throw new AppError('Erreur lors de la récupération de l\'utilisateur', 500);
    }

    const shifts = shiftsResult.value;
    const originalAccepter = accepterResult.value;
    const categorizedDemands = categorizedResult.status === 'fulfilled'
        ? categorizedResult.value
        : [updatedDemand];


    console.log("Withdraw from demand", originalAccepter?.name, "  | cancelledDemands : ", cancelledDemands.length);

    await updatedDemand.populate([
        { path: 'posterId', select: 'name lastName email' },
    ]);

    sendWithdrawalEmail(updatedDemand, originalAccepter)
        .then(({ sent }) =>
            console.log('📧 Notifications envoyées:', { demandId: updatedDemand._id, sent })
        )
        .catch((err) => console.error('❌ Erreur notification:', err));

    return { shift: shifts[0], updatedDemand: categorizedDemands[0], cancelledDemands };
}
