import Demand from '../../models/Demand.js';
import { dayFilter } from '../../utils/dates/dayAccess.js';
import { AppError } from '../../error/AppError.js';

/**
 * La demande en attente d'un utilisateur un jour donné : la seule définition. Tant qu'elle existe, ce jour ne change pas
 * (`assertDayNotOffered`) : ceux qui la voient décident sur la vacation et les horaires annoncés. Il l'annule pour modifier.
 */
export const hasOpenDemandOn = async (userId, day, { session = null } = {}) =>
    Boolean(await Demand.exists({
        posterId: userId,
        status: 'open',
        deleted: { $ne: true },
        ...dayFilter('posterShift.day', 'posterShift.date', { eq: day }),
    }).session(session));

/** À appeler avant toute écriture d'un utilisateur sur son planning d'un jour (la note du jour n'est pas concernée) */
export async function assertDayNotOffered (userId, day) {
    if (await hasOpenDemandOn(userId, day)) {
        throw new AppError('Vous avez une demande en attente ce jour : annulez-la avant de modifier la journée', 422, 'DEMAND_OPEN_ON_DAY');
    }
}
