import Center from '../../models/Center.js';
import { findOrThrow } from '../../utils/mongo.js';
import { AppError } from '../../error/AppError.js';

/**
 * Le centre, s'il existe et n'est pas supprimé ; 404 sinon. À appeler avant d'y rattacher quoi que ce soit (compte, équipe,
 * demande de mutation) : un centre supprimé reste en base mais plus rien ne doit y entrer.
 * @param {string} centerId
 * @param {{ session?: ClientSession, message?: string }} [opts]
 */
export async function findLiveCenter (centerId, { session = null, message = 'Centre non trouvé' } = {}) {
    const center = await findOrThrow(Center, centerId, { message, session });
    if (center.deleted) throw new AppError(message, 404);
    return center;
}
