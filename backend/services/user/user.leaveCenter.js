import { todayIn } from '../../utils/dates/plainDate.js';
import { getCenterTimeZone } from '../center/center.timezone.js';
import { endTeamMembership } from '../team/team.membership.js';
import { manualPendingTransfersFilter, cancelManualPendingTransfers } from '../transaction/transaction.pending.js';
import { notifyDemandChanges } from '../email/demand/demand.changeNotifications.js';
import { notifyPointTransferCancelled } from '../email/email.pointTransfer.js';
import { describePendingTransfers, previewUserPeriodImpact, sanitizeUserPeriods } from './user.sanitizePeriod.js';
import { isLastCenterAdmin } from './user.account.roles.js';

/**
 * Quitter un centre : une seule règle, quelle que soit la raison (mutation acceptée, rattachement par l'administrateur principal,
 * centre supprimé). Rien de l'ancien centre ne suit le compte :
 *  - plus d'équipe à partir d'aujourd'hui, jour de l'ancien centre (les équipes passées restent, le planning passé en dépend) ;
 *  - plus de demande de mutation en cours ;
 *  - un administrateur local ne l'est plus (le rôle vaut pour un centre ; l'administrateur principal garde le sien) ;
 *  - la période à venir est assainie et les transferts de points différés manuels sont annulés.
 * Ce qui relève d'une raison précise (points remis à zéro à la mutation) reste à l'appelant.
 */

const todayOf = async (centerId) => todayIn(await getCenterTimeZone(centerId)).toString();

const losesAdminRole = (user) => user.adminType === 'local';

/** Les champs du compte une fois le centre quitté (sans lecture ni écriture) */
export const fieldsOnLeavingCenter = (user, today) => ({
    teams: endTeamMembership(user.teams, today),
    pendingCenterTransfer: null,
    ...(losesAdminRole(user) ? { isAdmin: false, adminType: null } : {}),
});

/** Ce que quitter son centre ferait à ce compte, sans rien modifier */
export async function previewLeavingCenter (user) {
    const from = await todayOf(user.centerId);
    const { demands, entries } = await previewUserPeriodImpact(user._id, { from });
    return {
        from,
        demands,
        entries,
        pendingTransfers: await describePendingTransfers(manualPendingTransfersFilter(user._id)),
        losesAdminRole: losesAdminRole(user),
        isLastCenterAdmin: await isLastCenterAdmin(user),
    };
}

/**
 * Fait passer le compte de son centre à `toCenterId` et l'enregistre, dans la transaction fournie. Le centre n'est changé qu'ici,
 * après que « aujourd'hui » a été lu dans l'ancien. Appeler `notifyLeftCenter` après la validation.
 * @param {Object} user - document lu dans la session ; d'autres modifications déjà posées dessus sont enregistrées avec
 * @param {{ toCenterId: string, session: ClientSession }} options - le centre d'arrivée doit avoir été contrôlé (`findLiveCenter`)
 * @returns {Promise<{ cancelled: string[], withdrawn: Array, cancelledTransferIds: Array }>}
 */
export async function leaveCenter (user, { toCenterId, session }) {
    const today = await todayOf(user.centerId);
    const { cancelled, withdrawn } = await sanitizeUserPeriods([{ userId: user._id, from: today }], { session });
    const cancelledTransferIds = await cancelManualPendingTransfers(user._id, { session });

    user.set({ ...fieldsOnLeavingCenter(user, today), centerId: toCenterId });
    await user.save({ session });

    return { cancelled, withdrawn, cancelledTransferIds };
}

/** Après la validation : les tiers touchés par les demandes et les transferts annulés sont prévenus. Ne lève jamais. */
export async function notifyLeftCenter ({ cancelled, withdrawn, cancelledTransferIds }, { actorId } = {}) {
    notifyDemandChanges({ cancelledIds: cancelled, withdrawn, actorId });
    for (const transferId of cancelledTransferIds) {
        await notifyPointTransferCancelled(transferId, 'centerTransfer');
    }
}
