import Team from '../../models/Team.js';
import { findOrThrow } from '../../utils/mongo.js';
import { AppError } from '../../error/AppError.js';

/**
 * Une équipe supprimée reste en base (le planning passé en dépend) mais n'existe plus pour une action : la lire, la rejoindre, la
 * renommer, la déplacer. Toute action sur une équipe passe par ces contrôles.
 */

const NOT_FOUND = 'Équipe non trouvée';

/** L'équipe, si elle existe et n'est pas supprimée ; 404 sinon */
export async function findLiveTeam (teamId, { session = null } = {}) {
    const team = await findOrThrow(Team, teamId, { message: NOT_FOUND, session });
    if (team.deleted) throw new AppError(NOT_FOUND, 404);
    return team;
}

/** Pour une liste d'équipes (réordonnancement) : 404 si l'une d'elles est supprimée */
export async function assertNoDeletedTeam (teamIds) {
    if (await Team.exists({ _id: { $in: teamIds }, deleted: true })) throw new AppError(NOT_FOUND, 404);
}
