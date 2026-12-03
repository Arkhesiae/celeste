/**
 * Les points qu'une demande peut coûter à son auteur, face à son solde :
 *  - **refus** (`exceedsBalance`, contrôlé à la publication) : le solde au jour de la vacation, moins ce que la demande peut coûter,
 *    passerait sous le minimum. Ce solde tient compte des transferts en attente jusqu'à ce jour (ceux qu'on doit recevoir aussi) ;
 *  - **avertissement** (`getPointsForecast`) : ce que le solde actuel ne dit pas. Les transferts en attente et les demandes encore
 *    ouvertes, qui ne créent leur transfert qu'à l'acceptation, peuvent faire passer sous le minimum ; le transfert serait alors
 *    annulé par la tâche des transferts (transaction.scheduled.js). Il ne bloque rien.
 */
import Demand from '../../models/Demand.js';
import User from '../../models/User.js';
import PointTransfer from '../../models/PointTransfer.js';
import { MIN_POINTS_BALANCE } from '../../config/points.js';
import { AppError } from '../../error/AppError.js';
import { findOrThrow } from '../../utils/mongo.js';
import { sameId } from '../../utils/ids.js';
import { posterDayOf } from '../../utils/dates/dayAccess.js';
import { toPlainDate, todayIn } from '../../utils/dates/plainDate.js';
import { getCenterTimeZone } from '../center/center.timezone.js';
import { upcomingDemandFilter } from './demand.past.js';

/** Ce qu'une demande peut coûter à son auteur : son option la plus chère (remplacement ou permutation) */
export const demandCost = (points, acceptedSwitches = []) =>
    acceptedSwitches.reduce((highest, { points: option }) => (option > highest ? option : highest), points);

export const exceedsBalance = (balance, cost) => balance - cost < MIN_POINTS_BALANCE;

/** Le solde au jour `day` (inclus) avec les seuls transferts en attente, des engagements fermes. Pure. */
export const balanceAt = (balance, movements, day) =>
    movements.reduce((sum, movement) => (movement.day <= day ? sum + movement.delta : sum), balance);

/**
 * Les transferts en attente de l'utilisateur, en mouvements datés (un transfert échu qui attend encore la tâche compte à partir
 * d'aujourd'hui) et en totaux.
 */
async function pendingMovements(userId, today) {
    const transfers = await PointTransfer.find({ status: 'pending', $or: [{ sender: userId }, { receiver: userId }] })
        .select('sender amount effectiveDate')
        .lean();
    const pending = { sent: 0, received: 0 };
    const movements = transfers.map(({ sender, amount, effectiveDate }) => {
        const sent = sameId(sender, userId);
        pending[sent ? 'sent' : 'received'] += amount;
        const due = effectiveDate ? toPlainDate(effectiveDate).toString() : today;
        return { day: due > today ? due : today, delta: sent ? -amount : amount };
    });
    return { movements, pending };
}

/**
 * Refuse la publication quand le solde au jour de la vacation, moins le coût de la demande, passerait sous le minimum. Un solde
 * actuel bas est donc permis tant que des transferts en attente le relèvent avant ce jour.
 * @param {{ _id: *, points: number, centerId: * }} user
 * @param {string} day - jour de la vacation (YYYY-MM-DD)
 * @param {number} cost - `demandCost`
 */
export async function assertCanAffordDemand(user, day, cost) {
    const today = todayIn(await getCenterTimeZone(user.centerId)).toString();
    const { movements } = await pendingMovements(user._id, today);
    if (exceedsBalance(balanceAt(user.points, movements, day), cost)) {
        throw new AppError("Vous ne pouvez pas poster cette demande, vous n'avez pas assez de points", 400);
    }
}

/**
 * Le point le plus bas du solde à partir de la nouvelle demande, si tout ce qui est engagé se réalise : les mouvements dans l'ordre
 * des jours (les débits d'abord le même jour). Ce qui précède la demande n'en dépend pas et n'est pas retenu. Pure.
 *
 * @param {number} balance - solde actuel
 * @param {Array<{ day: string, delta: number }>} movements - les engagements déjà pris
 * @param {{ day: string, cost: number }} next - la demande à publier
 * @returns {{ lowest: number, atRisk: boolean }} une demande gratuite ne met rien en risque
 */
export function forecastDemand(balance, movements, { day, cost }) {
    const added = { day, delta: -cost, isNew: true };
    const timeline = [...movements, added].sort((a, b) => a.day.localeCompare(b.day) || a.delta - b.delta);
    let running = balance;
    let lowest = Infinity;
    let reached = false;
    for (const movement of timeline) {
        running += movement.delta;
        reached ||= Boolean(movement.isNew);
        if (reached) lowest = Math.min(lowest, running);
    }
    return { lowest, atRisk: cost > 0 && lowest < MIN_POINTS_BALANCE };
}

/**
 * Avant de publier une demande : serait-elle refusée, ou risque-t-elle de faire passer sous le minimum ?
 * @param {string} userId - l'auteur
 * @param {{ day: string, cost: number }} next - le jour de la vacation (YYYY-MM-DD) et le coût de la demande (`demandCost`)
 * @returns {Promise<{ balance: number, balanceOnDay: number, minimum: number, refused: boolean, atRisk: boolean, lowest: number,
 *   openDemands: { count: number, points: number }, pending: { sent: number, received: number } }>}
 */
export async function getPointsForecast(userId, { day, cost }) {
    const user = await findOrThrow(User, userId, { message: 'Utilisateur non trouvé', select: 'points centerId' });
    const today = todayIn(await getCenterTimeZone(user.centerId)).toString();

    const [{ movements, pending }, demands] = await Promise.all([
        pendingMovements(userId, today),
        // Les demandes passées ne peuvent plus être acceptées, que la tâche d'expiration les ait closes ou non
        Demand.find({ posterId: userId, status: 'open', deleted: false, ...upcomingDemandFilter(today) })
            .select('points acceptedSwitches posterShift')
            .lean(),
    ]);

    const openDemands = { count: 0, points: 0 };
    for (const demand of demands) {
        const highest = demandCost(demand.points, demand.acceptedSwitches);
        if (!(highest > 0)) continue;
        openDemands.count += 1;
        openDemands.points += highest;
        movements.push({ day: posterDayOf(demand), delta: -highest });
    }

    return {
        balance: user.points,
        // Le solde au jour de la vacation, avec les transferts en attente seuls
        balanceOnDay: balanceAt(user.points, movements, day),
        minimum: MIN_POINTS_BALANCE,
        refused: exceedsBalance(balanceAt(user.points, movements, day), cost),
        ...forecastDemand(user.points, movements, { day, cost }),
        openDemands,
        pending,
    };
}
