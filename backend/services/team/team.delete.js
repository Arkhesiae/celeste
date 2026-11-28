import Team from '../../models/Team.js';
import User from '../../models/User.js';
import { inTransaction } from '../../utils/mongo.js';
import { fullName } from '../../utils/names.js';
import { todayIn } from '../../utils/dates/plainDate.js';
import { getCenterTimeZone } from '../center/center.timezone.js';
import { buildTeamSegments, diffTeamSegments } from './team.segments.js';
import { removeTeamFromOccurrences } from './team.membership.js';
import { findLiveTeam } from './team.find.js';
import { teamShortageAfterRemoval } from './team.staffing.js';
import { AppError } from '../../error/AppError.js';
import { previewUserPeriodImpact, sanitizeUserPeriods } from '../user/user.sanitizePeriod.js';
import { notifyDemandChanges } from '../email/demand/demand.changeNotifications.js';

/**
 * Suppression (logique) d'une équipe. L'équipe est marquée supprimée, jamais effacée : le planning passé de ceux qui y étaient se
 * calcule toujours à partir d'elle. À partir d'aujourd'hui (jour de son centre) plus personne n'y est (`removeTeamFromOccurrences`),
 * et pour chaque utilisateur les jours où elle était la sienne à partir de là sont assainis (`sanitizeUserPeriods` : demandes
 * annulées ou désistement, entrées de calendrier liées à une vacation désactivées). Une seule transaction (replica set, known
 * issue #119) ; les tiers sont prévenus par email après la validation.
 *
 * Supprimer une équipe dont un tour de service a besoin (il en resterait moins que de jours, team.staffing.js) ne devrait pas arriver :
 * un changement du nombre d'équipes est rarissime. C'est donc réservé à l'administrateur principal, qui doit en plus le reconnaître
 * explicitement. Un administrateur local supprime librement une équipe en trop. Les équipes qui ont encore des membres se suppriment
 * (chacun choisit son équipe : attendre qu'elles soient vides n'est pas réaliste).
 */

/** Refuse (403) à qui n'est pas l'administrateur principal la suppression d'une équipe nécessaire à un tour */
const assertMayDelete = (shortage, actor) => {
    if (shortage && actor?.adminType !== 'master') {
        throw new AppError(
            `Cette équipe est nécessaire au tour de service : il n'en resterait que ${shortage.teamsAfter} pour ${shortage.requiredTeams} jours. `
            + 'Contactez l\'administrateur principal.',
            403, 'TEAM_NEEDED_BY_ROTATION',
        );
    }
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
        const changes = diffTeamSegments(buildTeamSegments(user.teams), buildTeamSegments(teams));
        // « Sans équipe » : au moins un jour où rien ne remplace l'équipe supprimée (celui qui ne perd qu'un renfort ou une
        // affectation à venir retrouve la sienne)
        const leftWithoutTeam = changes.some((change) => change.newTeam === null);
        return [{ user, teams, periods: changes.map(({ from, to }) => ({ from, to })), leftWithoutTeam }];
    });
};

const todayOf = async (team) => todayIn(await getCenterTimeZone(team.center)).toString();

/** Les listes de plusieurs périodes réunies : une demande à cheval sur deux périodes n'y figure qu'une fois */
const uniqueById = (items) => [...new Map(items.map((item) => [item.id, item])).values()];

/**
 * Ce que la suppression ferait, sans rien modifier : à montrer à l'administrateur avant confirmation. Tous ceux qui perdent
 * l'équipe sont listés, même sans rien à annuler.
 * `shortage` : le manque d'équipes que la suppression créerait (`null` sinon) ; refusé (403) ici déjà à un administrateur local.
 * @returns {Promise<{ team: { _id, name: string }, from: string, shortage: Object|null,
 *   members: Array<{ userId, name: string, leftWithoutTeam: boolean, demands: Array, entries: Array }> }>}
 */
export async function previewTeamDeletion (teamId, { actor } = {}) {
    const team = await findLiveTeam(teamId);
    const today = await todayOf(team);
    const shortage = await teamShortageAfterRemoval(team.center, today);
    assertMayDelete(shortage, actor);

    const members = [];
    for (const { user, periods, leftWithoutTeam } of await planDeparture(team, today)) {
        const impacts = [];
        for (const period of periods) impacts.push(await previewUserPeriodImpact(user._id, period));
        members.push({
            userId: user._id,
            name: fullName(user),
            leftWithoutTeam,
            demands: uniqueById(impacts.flatMap((impact) => impact.demands)),
            entries: uniqueById(impacts.flatMap((impact) => impact.entries)),
        });
    }

    return { team: { _id: team._id, name: team.name }, from: today, shortage, members };
}

/**
 * Supprime l'équipe (voir en tête du fichier).
 * @param {string} teamId
 * @param {{ actor?: { userId: string, adminType: string }, acknowledgeShortage?: boolean }} [opts] - `actor` : qui supprime (n'est
 *   pas notifié par email) ; `acknowledgeShortage` : exigé, en plus du rôle, quand le tour manquerait d'équipes
 * @returns {Promise<{ members: number, cancelled: number, withdrawn: number, deactivated: number }>}
 */
export async function deleteTeam (teamId, { actor, acknowledgeShortage = false } = {}) {
    const done = await inTransaction(async (session) => {
        const team = await findLiveTeam(teamId, { session });
        const today = await todayOf(team);
        // Relu dans la transaction : l'aperçu a pu être pris quand le centre avait assez d'équipes
        const shortage = await teamShortageAfterRemoval(team.center, today, { session });
        assertMayDelete(shortage, actor);
        if (shortage && !acknowledgeShortage) {
            throw new AppError('Confirmez qu\'une vacation du tour de service ne sera plus tenue par aucune équipe.', 400, 'TEAM_SHORTAGE_NOT_ACKNOWLEDGED');
        }
        const departures = await planDeparture(team, today, session);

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
    notifyDemandChanges({ cancelledIds: done.cancelled, withdrawn: done.withdrawn, actorId: actor?.userId });

    return {
        members: done.members,
        cancelled: done.cancelled.length,
        withdrawn: done.withdrawn.length,
        deactivated: done.deactivated,
    };
}
