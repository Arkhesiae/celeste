import { findOrThrow, inTransaction } from '../../utils/mongo.js';
import { toDay } from '../../utils/dates/dayFields.js';
import { occurrenceDays } from '../../utils/dates/dayAccess.js';
import { todayIn } from '../../utils/dates/plainDate.js';
import { sameId, isValidId } from '../../utils/ids.js';
import User from '../../models/User.js';
import Team from '../../models/Team.js';
import { AppError } from '../../error/AppError.js';
import { buildTeamSegments, diffTeamSegments } from '../team/team.segments.js';
import { hasPeriodImpact, previewUserPeriodImpact, sanitizeUserPeriods } from './user.sanitizePeriod.js';
import { getCenterTimeZone } from '../center/center.timezone.js';
import { notifyDemandChanges } from '../email/demand/demand.changeNotifications.js';
import { isActiveAccount } from '../../utils/accounts.js';
import { findLiveTeam } from '../team/team.find.js';
import { endTeamMembership } from '../team/team.membership.js';
import { getTeamAtDay } from '../team/team.atDay.js';


// ─── Helpers ──────────────────────────────────────────────────────────────────

/**
 * Prépare un changement d'équipe sans rien écrire : segments avant/après, périodes modifiées
 * (bornes incluses, `to: null` = sans limite).
 */
function planTeamChange (user, afterTeams) {
    const before = buildTeamSegments(user.teams);
    const after = buildTeamSegments(afterTeams);
    return { before, after, changes: diffTeamSegments(before, after) };
}

/**
 * Le passé ne se modifie pas : une période changée ne peut pas commencer avant aujourd'hui, dans le fuseau du centre de
 * l'utilisateur. Les jours sont des clés `YYYY-MM-DD`, comparées telles quelles.
 */
async function assertNoPastChange (user, { changes }) {
    if (!changes.length) return;
    const today = todayIn(await getCenterTimeZone(user.centerId)).toString();
    if (changes.some(({ from }) => from < today)) {
        throw new AppError("Un changement d'équipe ne peut pas modifier le passé : il doit commencer aujourd'hui ou plus tard", 400, 'TEAM_CHANGE_PAST');
    }
}

/**
 * Charge l'impact de chaque période modifiée. Retourne `null` si rien n'est affecté,
 * sinon la réponse d'approbation (renvoyée en 409 par le contrôleur) : segments avant/après pour
 * l'affichage graphique, et pour chaque période les demandes à annuler / dont se désister
 * et les entrées de calendrier qui seront annulées.
 */
async function buildApprovalRequest (user, { before, after, changes }) {
    const impacts = await Promise.all(changes.map((change) => previewUserPeriodImpact(user._id, change)));

    if (!impacts.some(hasPeriodImpact)) {
        return null;
    }

    const teamIds = [...new Set([...before, ...after].map((s) => s.teamId)
        .concat(changes.flatMap((c) => [c.oldTeam, c.newTeam]).filter(Boolean)))];
    const teams = await Team.find({ _id: { $in: teamIds } }).select('name');

    return {
        needsApproval: true,
        message: "Ce changement d'équipe annulera des demandes et des entrées de calendrier. Confirmation requise.",
        segments: { before, after },
        teams: Object.fromEntries(teams.map((team) => [team._id.toString(), team.name])),
        changes: changes.map((change, i) => ({ ...change, ...impacts[i] })),
    };
}

/**
 * Assainit chaque période modifiée (demandes + entrées de calendrier) puis enregistre les nouvelles
 * occurrences — le tout dans la transaction fournie.
 */
async function sanitizeAndSaveTeams (user, afterTeams, changes, session) {
    const periods = changes.map(({ from, to }) => ({ userId: user._id, from, to }));
    const { cancelled, withdrawn } = await sanitizeUserPeriods(periods, { session });

    user.teams = afterTeams;
    await user.save({ session });

    // changes + demandes annulées (cascade comprise) / dont l'utilisateur s'est retiré, pour prévenir les tiers après le commit
    return { changes, cancelled, withdrawn };
}

/**
 * Applique un changement d'équipe : sans `confirmed`, retourne une demande d'approbation si des demandes
 * ou entrées de calendrier seraient affectées ; sinon (ou une fois confirmé) l'applique en transaction.
 * @param {string} userId
 * @param {(user) => Array} computeAfter - occurrences après changement (peut lever une AppError)
 * @param {boolean} confirmed
 * @param {string} [actorId] - qui déclenche le changement : n'est pas notifié par email (voir notifyDemandChanges)
 */
async function applyTeamChange (userId, computeAfter, confirmed, actorId) {
    if (!confirmed) {
        const user = await findOrThrow(User, userId, { message: 'Utilisateur non trouvé' });
        const plan = planTeamChange(user, computeAfter(user));
        await assertNoPastChange(user, plan);
        const approval = await buildApprovalRequest(user, plan);
        if (approval) return approval;
    }

    const { changes, cancelled, withdrawn } = await inTransaction(async (session) => {
        const user = await findOrThrow(User, userId, { message: 'Utilisateur non trouvé', session });
        const afterTeams = computeAfter(user);
        const plan = planTeamChange(user, afterTeams);
        await assertNoPastChange(user, plan);
        return sanitizeAndSaveTeams(user, afterTeams, plan.changes, session);
    });

    // Après le commit uniquement : les tiers touchés (contrepartie, demandes en cascade) sont prévenus par email
    notifyDemandChanges({ cancelledIds: cancelled, withdrawn, actorId });

    return { changes };
}


/**
 * Les occurrences sans celle désignée ; 404 si elle n'y est pas. La marque « sans équipe » ne se retire pas : l'ancienne équipe
 * reviendrait en vigueur.
 */
function withoutOccurrence (occurrences, occurrenceId, notFoundMessage) {
    const kept = occurrences.filter(t => !sameId(t._id, occurrenceId) || t.teamId === null);
    if (kept.length === occurrences.length) {
        throw new AppError(notFoundMessage, 404);
    }
    return kept;
}

/**
 * Les occurrences sans celles que la nouvelle affectation remplace : celles du même type (permanente, ou renfort) qui commencent le
 * même jour. À jour de début égal, la première de la liste l'emporte (`ownerAt`) : gardées, elles rendraient la nouvelle sans effet.
 * La marque « sans équipe » n'est pas une affectation : elle reste (une équipe du même jour passe déjà devant elle).
 */
function withoutSameStart (occurrences, { fromDay, isReinforcement }) {
    return occurrences.filter((occurrence) => {
        const { from, to } = occurrenceDays(occurrence);
        return occurrence.teamId === null || from !== fromDay || Boolean(to) !== isReinforcement;
    });
}

// ─── Service functions ────────────────────────────────────────────────────────

/**
 * Supprime une occurrence d'équipe d'un utilisateur
 * @param {string} userId
 * @param {string} occurrenceId
 * @param {{ confirmed?: boolean, actorId?: string }} [opts]
 * @returns {Promise<{ changes: Array } | { needsApproval: true, segments, teams, changes: Array }>}
 */
export async function deleteTeamOccurrence (userId, occurrenceId, { confirmed = false, actorId } = {}) {
    return applyTeamChange(
        userId,
        (user) => withoutOccurrence(user.teams, occurrenceId, 'Occurrence non trouvée'),
        confirmed,
        actorId,
    );
}

/**
 * Quitte son équipe : plus aucune équipe à partir d'aujourd'hui (jour du centre). Le passé reste, les changements et renforts à venir
 * sont retirés et la marque « sans équipe » est posée (`endTeamMembership`).
 * @param {string} userId
 * @param {{ confirmed?: boolean, actorId?: string }} [opts]
 * @returns {Promise<{ changes: Array } | { needsApproval: true, segments, teams, changes: Array }>}
 */
export async function leaveTeam (userId, { confirmed = false, actorId } = {}) {
    const { centerId } = await findOrThrow(User, userId, { message: 'Utilisateur non trouvé', select: 'centerId' });
    const today = todayIn(await getCenterTimeZone(centerId)).toString();
    return applyTeamChange(userId, (user) => {
        // Sans ce refus, une page restée ouverte retirerait les changements à venir de quelqu'un qui n'a déjà plus d'équipe
        if (!getTeamAtDay(user.teams, today)) {
            throw new AppError("Aucune équipe à quitter aujourd'hui", 400, 'NO_TEAM_TO_LEAVE');
        }
        return endTeamMembership(user.teams, today);
    }, confirmed, actorId);
}

/**
 * Assigne une équipe à un utilisateur
 * @param {string} userId
 * @param {{ teamId: string, fromDate: string, toDate?: string }} newTeam
 * @param {{ confirmed?: boolean, replaceOccurrenceId?: string, actorId?: string }} [opts]
 *   replaceOccurrenceId : occurrence remplacée par la nouvelle, dans le même changement. Sans lui aussi, la nouvelle remplace les
 *   occurrences du même type qui commencent le même jour (voir `withoutSameStart`)
 * @returns {Promise<{ changes: Array } | { needsApproval: true, segments, teams, changes: Array }>}
 */
export async function assignTeamToUser (userId, newTeam, { confirmed = false, replaceOccurrenceId, actorId } = {}) {
    if (!newTeam.teamId || !newTeam.fromDate) {
        throw new AppError('teamId and fromDate are required', 400);
    }
    if (!isValidId(newTeam.teamId)) {
        throw new AppError("Identifiant d'équipe invalide", 400);
    }
    // Les dates sont des jours `YYYY-MM-DD` : elles se comparent telles quelles. Une fin avant le début serait enregistrée puis ignorée par `buildTeamSegments`
    if (newTeam.toDate && newTeam.toDate < newTeam.fromDate) {
        throw new AppError('La date de fin ne peut pas précéder la date de début', 400);
    }

    const teamExists = await findLiveTeam(newTeam.teamId);
    return applyTeamChange(userId, (user) => {
        // Un compte désactivé n'appartient à aucune équipe (user.deactivate.js) : à réactiver d'abord. Pas de 403 ACCOUNT_INACTIVE,
        // que le front réserve au compte de l'appelant
        if (!isActiveAccount(user)) {
            throw new AppError('Ce compte est désactivé : réactivez-le avant de lui assigner une équipe', 400, 'TARGET_ACCOUNT_INACTIVE');
        }
        if (!sameId(teamExists.center, user.centerId)) {
            throw new AppError("Erreur dans la correspondance entre l'équipe et le centre", 400);
        }

        let kept = replaceOccurrenceId
            ? withoutOccurrence(user.teams, replaceOccurrenceId, 'Occurrence à remplacer non trouvée')
            : [...user.teams];
        kept = withoutSameStart(kept, { fromDay: toDay(newTeam.fromDate), isReinforcement: Boolean(newTeam.toDate) });

        // Une équipe permanente peut commencer avant la marque « sans équipe » (centre d'arrivée à un autre fuseau) : la marque,
        // plus récente, la masquerait. Elle recule à ce jour (à égalité l'équipe passe devant), et reste là si l'équipe est retirée
        // TEMPORARY(day-fields): `fromDate` disparaît avec l'ancien champ
        if (!newTeam.toDate) {
            const from = toDay(newTeam.fromDate);
            kept = kept.map((t) => (t.teamId === null && occurrenceDays(t).from > from
                ? { ...(t.toObject?.() ?? t), fromDate: newTeam.fromDate, fromDay: from }
                : t));
        }

        return [...kept, {
            teamId: newTeam.teamId, fromDate: newTeam.fromDate, toDate: newTeam.toDate,
            fromDay: toDay(newTeam.fromDate), toDay: toDay(newTeam.toDate),
        }];
    }, confirmed, actorId);
}
