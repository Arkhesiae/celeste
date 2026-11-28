import User, { LegacyUser } from '../../models/User.js';
import { findOrThrow, inTransaction } from '../../utils/mongo.js';
import { fullName } from '../../utils/names.js';
import { AppError } from '../../error/AppError.js';
import { sameId } from '../../utils/ids.js';
import { findLiveCenter } from '../center/center.find.js';
import { isLastCenterAdmin } from './user.account.roles.js';
import { leaveCenter, notifyLeftCenter, previewLeavingCenter } from './user.leaveCenter.js';
import { hasPeriodImpact } from './user.sanitizePeriod.js';
import { sendEmailApproval, sendEmailRejection } from '../email/email.approval.js';

/**
 * Compte d'un utilisateur : disponibilité de l'e-mail, approbation d'une inscription, rôle d'administrateur,
 * rattachement à un centre, rejet d'une inscription (la suppression d'un compte est dans user.delete.js).
 */

/** Disponibilité d'une adresse e-mail (et existence d'un ancien compte du même e-mail) */
export async function checkEmailAvailability (email) {
    const existingUser = await User.findOne({ email });
    const existingLegacyUser = await LegacyUser.findOne({ email });
    return { available: !existingUser, legacy: !!existingLegacyUser };
}

/** Approuve une inscription et prévient l'utilisateur par e-mail */
export async function approveUser (id) {
    const user = await User.findByIdAndUpdate(id, { registrationStatus: 'verified' }, { new: true });
    if (!user) {
        throw new AppError('Utilisateur non trouvé', 404);
    }

    await sendEmailApproval(user.email);
    return user;
}

/** Rejette une inscription en attente : supprime le compte et prévient l'utilisateur par e-mail */
export async function rejectPendingUser (id) {
    const user = await findOrThrow(User, id, { message: 'Utilisateur non trouvé' });
    if (user.registrationStatus !== 'pending') {
        throw new AppError('L\'utilisateur n\'est pas en attente d\'approbation', 400);
    }
    await User.findByIdAndDelete(id);
    await sendEmailRejection(user.email);
    return user;
}

/** Promeut un utilisateur administrateur local de son centre */
export async function makeUserLocalAdmin (id) {
    const user = await findOrThrow(User, id, { message: 'Utilisateur non trouvé' });
    if (!user.centerId) {
        throw new AppError('Aucun centre trouvé pour cet utilisateur', 404);
    }

    user.isAdmin = true;
    user.adminType = "local";
    await user.save();
}

/**
 * Retire le rôle d'administrateur. Un centre peut rester sans administrateur local (l'administrateur principal en nomme un au
 * besoin), mais pas par mégarde : pour le dernier d'un centre, sans `confirmed`, rien n'est modifié et la fonction renvoie
 * `{ needsApproval: true, ... }`.
 * @param {{ confirmed?: boolean }} [opts]
 */
export async function removeUserAdmin (id, { confirmed = false } = {}) {
    const user = await findOrThrow(User, id, { message: 'Utilisateur non trouvé' });
    if (!confirmed && await isLastCenterAdmin(user)) {
        return {
            needsApproval: true,
            message: 'C\'est le dernier administrateur de son centre : le centre n\'aura plus d\'administrateur.',
            user: { _id: user._id, name: fullName(user), email: user.email },
            isLastCenterAdmin: true,
        };
    }

    user.isAdmin = false;
    user.adminType = null;
    await user.save();
    return {};
}

/**
 * Rattache un utilisateur à un autre centre, sans demande de sa part. Outil exceptionnel de l'administrateur principal (correction,
 * tests) : le parcours normal est la demande de mutation (services/centerTransfer/). Le compte quitte son centre selon la règle
 * commune (`leaveCenter`) ; ses points ne changent pas. Sans `confirmed`, si quelque chose serait annulé ou si le compte perdrait
 * son rôle d'administrateur local, rien n'est modifié et la fonction renvoie `{ needsApproval: true, ... }`.
 * @param {{ confirmed?: boolean, actorId?: string }} [opts] - `actorId` : n'est pas notifié par email
 */
export async function assignUserToCenter (userId, centerId, { confirmed = false, actorId } = {}) {
    const assertElsewhere = (user) => {
        if (sameId(user.centerId, centerId)) throw new AppError('L\'utilisateur est déjà assigné à ce centre', 400);
    };

    const user = await findOrThrow(User, userId, { message: 'Utilisateur non trouvé' });
    assertElsewhere(user);
    await findLiveCenter(centerId);

    if (!confirmed) {
        const impact = await previewLeavingCenter(user);
        if (hasPeriodImpact(impact) || impact.pendingTransfers.length || impact.losesAdminRole) {
            return {
                needsApproval: true,
                message: 'Ce changement de centre demande une confirmation.',
                user: { _id: user._id, name: fullName(user), email: user.email },
                ...impact,
            };
        }
    }

    const done = await inTransaction(async (session) => {
        const current = await findOrThrow(User, userId, { message: 'Utilisateur non trouvé', session });
        assertElsewhere(current);
        await findLiveCenter(centerId, { session });
        return leaveCenter(current, { toCenterId: centerId, session });
    });
    await notifyLeftCenter(done, { actorId });

    return { cancelled: done.cancelled.length, withdrawn: done.withdrawn.length };
}
