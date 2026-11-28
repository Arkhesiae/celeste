import Team from '../../models/Team.js';
import User from '../../models/User.js';
import { findOrThrow, inTransaction } from '../../utils/mongo.js';
import { fullName } from '../../utils/names.js';
import { todayIn } from '../../utils/dates/plainDate.js';
import { AppError } from '../../error/AppError.js';
import { getCenterTimeZone } from '../center/center.timezone.js';
import { buildTeamSegments, diffTeamSegments } from './team.segments.js';
import { removeTeamFromOccurrences } from './team.membership.js';
import { previewUserPeriodImpact, sanitizeUserPeriods } from '../user/user.sanitizePeriod.js';
import { notifyDemandChanges } from '../email/demand/demand.changeNotifications.js';

/**
 * Suppression (logique) d'une équipe. L'équipe est marquée supprimée, jamais effacée : le planning passé de ceux qui y étaient se
 * calcule toujours à partir d'elle. À partir d'aujourd'hui (jour de son centre) plus personne n'y est (`removeTeamFromOccurrences`),
 * et pour chaque utilisateur les jours où elle était la sienne à partir de là sont assainis (`sanitizeUserPeriods` : demandes
 * annulées ou désistement, entrées de calendrier liées à une vacation désactivées). Une seule transaction (replica set, known
 * issue #21) ; les tiers sont prévenus par email après la validation.
 */

const findLiveTeam = async (teamId, session = null) => {
    const team = await findOrThrow(Team, teamId, { message: 'Équipe non trouvée', session });
    if (team.deleted) throw new AppError('Équipe non trouvée', 404);
    return team;
};

/**
 * Ce que la suppression change pour chaque utilisateur concerné (lecture seule) : ses occurrences après coup et les périodes, à partir
 * d'aujourd'hui, où il tenait l'équipe. Les comptes désactivés et les anciens du centre sont examinés aussi : ceux qui n'ont plus
 * rien à y perdre ne sont pas retenus.
 * @returns {Promise<Array<{ user: Object, teams: Array, periods: Array<{ from: string, to: string|null }> }>>}
 */
const planDeparture = async (team, today, session = null) => {
    const users = await User.find({ 'teams.teamId': team._id }).select('name lastName teams').session(session);

    return users.flatMap((user) => {
        const teams = removeTeamFromOccurrences(user.teams, team._id, today);
        if (!teams) return [];
        const periods = diffTeamSegments(buildTeamSegments(user.teams), buildTeamSegments(teams))
            .map(({ from, to }) => ({ from, to }));
        return [{ user, teams, periods }];
    });
};

const todayOf = async (team) => todayIn(await getCenterTimeZone(team.center)).toString();

/** Les listes de plusieurs périodes réunies : une demande à cheval sur deux périodes n'y figure qu'une fois */
const uniqueById = (items) => [...new Map(items.map((item) => [item.id, item])).values()];

/**
 * Ce que la suppression ferait, sans rien modifier : à montrer à l'administrateur avant confirmation. Tous ceux qui perdent
 * l'équipe sont listés, même sans rien à annuler.
 * @returns {Promise<{ team: { _id, name: string }, from: string, members: Array<{ userId, name: string, demands: Array, entries: Array }> }>}
 */
export async function previewTeamDeletion (teamId) {
    const team = await findLiveTeam(teamId);
    const today = await todayOf(team);

    const members = [];
    for (const { user, periods } of await planDeparture(team, today)) {
        const impacts = [];
        for (const period of periods) impacts.push(await previewUserPeriodImpact(user._id, period));
        members.push({
            userId: user._id,
            name: fullName(user),
            demands: uniqueById(impacts.flatMap((impact) => impact.demands)),
            entries: uniqueById(impacts.flatMap((impact) => impact.entries)),
        });
    }

    return { team: { _id: team._id, name: team.name }, from: today, members };
}

/**
 * Supprime l'équipe (voir en tête du fichier).
 * @param {string} teamId
 * @param {{ actorId?: string }} [opts] - qui supprime : n'est pas notifié par email
 * @returns {Promise<{ members: number, cancelled: number, withdrawn: number, deactivated: number }>}
 */
export async function deleteTeam (teamId, { actorId } = {}) {
    const done = await inTransaction(async (session) => {
        const team = await findLiveTeam(teamId, session);
        const departures = await planDeparture(team, await todayOf(team), session);

        const periods = departures.flatMap(({ user, periods: own }) => own.map((period) => ({ userId: user._id, ...period })));
        const sanitized = await sanitizeUserPeriods(periods, { session });

        for (const { user, teams } of departures) {
            // updateOne et non save : un ancien compte qui ne passe plus la validation du schéma ne doit pas bloquer la suppression
            await User.updateOne({ _id: user._id }, { $set: { teams } }, { session });
        }
        await Team.updateOne({ _id: team._id }, { $set: { deleted: true } }, { session });

        return { ...sanitized, members: departures.length };
    });

    // Après le commit uniquement : une suppression annulée n'envoie rien
    notifyDemandChanges({ cancelledIds: done.cancelled, withdrawn: done.withdrawn, actorId });

    return {
        members: done.members,
        cancelled: done.cancelled.length,
        withdrawn: done.withdrawn.length,
        deactivated: done.deactivated,
    };
}
