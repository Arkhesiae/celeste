import Demand from '../../models/Demand.js';
import { formatDateFr } from '../../utils/dates/format.js';
import { posterDayOf } from '../../utils/dates/dayAccess.js';
import { inTransaction } from '../../utils/mongo.js';
import { sameId } from '../../utils/ids.js';
import { AppError } from '../../error/AppError.js';
import { computeUserShifts } from '../planning/planning.userShifts.js';
import { sendAcceptedDemandEmail } from '../email/demand/demand.emails.js';
import { addSubstitutionEntries } from '../calendarEntry/calendarEntry.register.js';
import * as scheduledTransactionService from '../transaction/transaction.scheduled.js';
import { acceptanceWarnings, assertCanAccept } from './demand.acceptCheck.js';

/**
 * Accepte une demande ou un échange de vacations. Sans `confirmed`, s'il y a quelque chose à signaler (`acceptanceWarnings`),
 * rien n'est modifié et la fonction renvoie `{ needsApproval: true, message, warnings }`. Ce qui est impossible est refusé dans
 * les deux cas (`assertCanAccept`).
 * @param {string} demandId
 * @param {string} userId
 * @param {Object} opts
 * @param {boolean} opts.isSwitch - true for shift swap, false for substitution
 * @param {boolean} [opts.confirmed] - les avertissements ont été vus
 */
export async function acceptOrSwapDemand (demandId, userId, { isSwitch = false, confirmed = false } = {}) {
    let demand, acceptedShiftPoints;

    try {
        if (!confirmed) {
            const context = await assertCanAccept(await Demand.findById(demandId), userId, { isSwitch });
            const warnings = await acceptanceWarnings(demandId, userId, context);
            if (warnings.length) {
                return { needsApproval: true, message: 'Cette acceptation demande une confirmation.', warnings };
            }
        }

        await inTransaction(async (session) => {
            ({ demand, acceptedShiftPoints } =
                await acceptDemandWithSession(demandId, userId, { session, isSwitch }));
        });
    } catch (error) {
        if (error instanceof AppError) throw error;
        // Le détail reste dans les logs : le texte brut d'une erreur ne doit pas arriver au client
        console.error(`Erreur lors de l'acceptation de la ${isSwitch ? 'permutation' : 'demande'} :`, error);
        throw new AppError(`Erreur lors de l'acceptation de la ${isSwitch ? 'permutation' : 'demande'}`, 500);
    }

    // Post-transaction : vacation de l'accepteur ce jour-là, avec les entrées de calendrier qui viennent d'être validées
    // (la vacation du demandeur pour un remplacement, la sienne échangée pour une permutation)
    const accepterShift = (await computeUserShifts([posterDayOf(demand)], userId))[0];

    // Post-transaction: populate for return value
    await demand.populate([
        { path: 'posterShift.shift', populate: { path: 'variations' } },
        { path: 'posterShift.selectedVariation' },
        { path: 'posterShift.teamId', select: 'name' },
        ...(isSwitch ? [
            { path: 'accepterShift.shift', populate: { path: 'variations' } },
            { path: 'accepterShift.selectedVariation' },
            { path: 'accepterShift.teamId', select: 'name' },
        ] : []),
    ]);

    const result = demand.toObject();

    // Populate for email only
    await demand.populate([
        { path: 'posterId', select: 'name lastName email' },
        { path: 'accepterId', select: 'name lastName email personalData.phoneNumber' },
    ]);

    sendAcceptedDemandEmail(demand)
        .then(({ sent }) =>
            console.log('📧 Notifications envoyées:', { demandId: demand._id, sent })
        )
        .catch((err) => console.error('❌ Erreur notification:', err));

    return isSwitch
        ? { demand: result, acceptedShiftPoints, shift: accepterShift }
        : { demand: result, shift: accepterShift };
}

export const acceptDemand = (demandId, userId, { confirmed = false } = {}) =>
    acceptOrSwapDemand(demandId, userId, { isSwitch: false, confirmed });
export const swapShifts = async (demandId, userId, { confirmed = false } = {}) => {
    const res = await acceptOrSwapDemand(demandId, userId, { isSwitch: true, confirmed });
    if (res.needsApproval) return res;
    return { demand: res.demand, acceptedShiftPoints: res.acceptedShiftPoints, shift: res.shift };
};

/**
 * Accepte une demande ou un échange de vacations
 * @param {string} demandId
 * @param {string} userId
 * @param {Object} opts
 * @param {boolean} opts.isSwitch - true for shift swap, false for substitution
 */
export async function acceptDemandWithSession (demandId, userId, { session, isSwitch = false }) {
    // L'une après l'autre : opérations concurrentes sur une session de transaction non supportées (known issue #48)
    const demand = await Demand.findById(demandId).session(session);
    const { swap, pointsEarned, accepterDay } = await assertCanAccept(demand, userId, { isSwitch, session });

    const acceptedShiftPoints = isSwitch ? pointsEarned : 0;
    if (swap) {
        demand.accepterShift = {
            shift: swap.shift._id,
            teamId: swap.team?._id ?? swap.team,
            selectedVariation: null,
            date: demand.posterShift.date,
            day: posterDayOf(demand),   // même jour que celui du demandeur
        };
    }

    // La vacation cédée vient-elle d'une demande ? Cette demande-ci en dépend alors : annuler l'autre annule celle-ci
    // (demand.cascade.js), sinon la vacation se retrouverait tenue par deux personnes et la sienne par personne
    const receivedFrom = swap ? accepterDay.substitution?.demandId : null;
    if (receivedFrom && !demand.dependsOn.some((parentId) => sameId(parentId, receivedFrom))) {
        demand.dependsOn.push(receivedFrom);
        demand.acceptanceDependsOn.push(receivedFrom);
    }

    demand.accepterId = userId;
    demand.status = 'accepted';
    demand.acceptedAt = new Date();
    demand.reminderSentAt = null;
    demand.updatedAt = new Date();
    await demand.save({ session });

    if (pointsEarned > 0) {
        await scheduledTransactionService.createScheduledTransaction({
            sender: demand.posterId,
            receiver: userId,
            amount: pointsEarned,
            type: 'replacement',
            request: demandId,
            description: `${isSwitch ? 'Permutation' : 'Remplacement'} du ${formatDateFr(posterDayOf(demand), { short: true })}`,
            scheduledDate: new Date(posterDayOf(demand))   // YYYY-MM-DD = minuit UTC
        }, { session });
    }

    // Les entrées de calendrier sont écrites dans la transaction ; la vacation de l'accepteur qui en résulte se calcule
    // après le commit (voir acceptOrSwapDemand) : computeUserShifts ne lit pas dans la session
    await addSubstitutionEntries(demand, { session });

    return { demand, acceptedShiftPoints };
}
