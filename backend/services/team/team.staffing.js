import Team from '../../models/Team.js';
import Rotation from '../../models/Rotation.js';
import { activationAt, activationTimelineOf } from '../rotation/rotation.timeline.js';

/**
 * Un centre a-t-il assez d'équipes pour ses tours de service ? Un tour compte un jour par équipe : avec moins d'équipes que de jours,
 * une vacation du cycle n'est tenue par personne. Comptent le tour en vigueur et ceux dont une activation est à venir (les tours
 * passés non : ils ne s'appliquent plus).
 */

/**
 * Le nombre d'équipes qu'il faut au centre à partir d'un jour : les jours du plus long de ces tours ; 0 sans tour en vigueur ni à venir.
 * @param {string} centerId
 * @param {string} today - YYYY-MM-DD, jour du centre
 * @param {{ session?: ClientSession }} [opts]
 */
export async function requiredTeamCount (centerId, today, { session = null } = {}) {
    const rotations = await Rotation.find({ centerId }).select('activationDates activationDays days').session(session).lean();
    const timeline = activationTimelineOf(rotations);
    const applicable = [activationAt(timeline, today), ...timeline.filter((activation) => activation.day > today)];
    return Math.max(0, ...applicable.filter(Boolean).map((activation) => activation.rotation.days?.length ?? 0));
}

/**
 * Le manque d'équipes qu'aurait le centre avec `removed` équipes de moins.
 * @returns {Promise<{ teamsAfter: number, requiredTeams: number }|null>} `null` s'il en resterait assez
 */
export async function teamShortageAfterRemoval (centerId, today, { removed = 1, session = null } = {}) {
    const requiredTeams = await requiredTeamCount(centerId, today, { session });
    const teamsAfter = await Team.countDocuments({ center: centerId, deleted: false }).session(session) - removed;
    return teamsAfter < requiredTeams ? { teamsAfter, requiredTeams } : null;
}
