import { Temporal } from '@js-temporal/polyfill';
import User from '../../models/User.js';
import { formatDateFr } from '../../utils/dates/format.js';
import { SHIFT_MAP_DAY_RADIUS } from '../../config/compatibility.js';
import Demand from '../../models/Demand.js';
import { Assignment } from '../../models/CalendarEntry.js';
import { sameId, idOf } from '../../utils/ids.js';
import { isActiveAccount } from '../../utils/accounts.js';
import { AppError } from '../../error/AppError.js';
import { getCenterTimeZone } from '../center/center.timezone.js';
import { computeUserShifts } from '../planning/planning.userShifts.js';
import { generateMapFromDemands } from '../planning/planning.shiftsMap.js';
import { categorize } from './compatibility/compatibility.categorize.js';
import { hasOpenDemandOn } from './demand.openOnDay.js';
import { assertDemandNotPast } from './demand.past.js';
import { ACCEPT_POINTS_WARNING_THRESHOLD } from '../../config/points.js';

/**
 * Peut-on accepter une demande ? Deux réponses distinctes :
 *  - `assertCanAccept` : ce qui est **refusé**, parce que c'est impossible ou que la demande n'est plus vraie ;
 *  - `acceptanceWarnings` : ce qui est **signalé** sans empêcher (vacation déjà tenue ce jour, total de points élevé, règles de
 *    travail, affectation posée ce jour, dispo, jour facultatif non confirmé) : l'accepteur confirme en connaissance de cause.
 */

/** Tient-il ce jour-là une vacation travaillée ? (une affectation travaillée n'est pas une vacation) */
export const holdsWorkShift = (dayResult) => Boolean(dayResult?.isWorked && dayResult.shiftData?.shift);

const refuse = (message, code, status = 400) => {
    throw new AppError(message, status, code);
};

/** La demande dit-elle encore vrai ? Son auteur est toujours là et tient toujours la vacation annoncée, de la même équipe */
const assertDemandStillValid = async (demand, day, session) => {
    const poster = await User.findById(demand.posterId).select('centerId isActive').session(session);
    const [posterDay] = poster ? await computeUserShifts([day], demand.posterId) : [];
    const stillHeld = isActiveAccount(poster)
        && sameId(poster.centerId, demand.centerId)
        && holdsWorkShift(posterDay)
        && sameId(idOf(posterDay.shiftData.shift), demand.posterShift.shift)
        && sameId(idOf(posterDay.shiftData.team), demand.posterShift.teamId);
    if (!stillHeld) {
        refuse('Cette demande n\'est plus à jour : son auteur ne tient plus la vacation proposée', 'DEMAND_OUTDATED');
    }
};

/**
 * Refuse (AppError) ce qui ne peut pas être accepté.
 * @param {Object} demand - la demande lue (dans la session le cas échéant), `posterShift.shift` non peuplé
 * @param {string} userId - celui qui accepte
 * @param {{ isSwitch?: boolean, session?: ClientSession }} [opts]
 * @returns {Promise<{ user: Object, day: string, accepterDay: Object, swap: Object|null, pointsEarned: number }>} l'accepteur,
 *   son planning du jour avant acceptation, pour une permutation la vacation qu'il cède (`swap.shift`, `swap.team`) et les points
 *   que l'acceptation lui rapporterait
 */
export async function assertCanAccept (demand, userId, { isSwitch = false, session = null } = {}) {
    if (!demand || demand.deleted) refuse('Demande non trouvée', undefined, 404);
    if (demand.status !== 'open') refuse("Cette demande n'est plus disponible");
    if (sameId(demand.posterId, userId)) refuse('Vous ne pouvez pas accepter votre propre demande');
    if (!isSwitch && demand.type === 'switch') refuse('Cette demande n\'accepte que les permutations', 'DEMAND_SWAP_ONLY');

    const user = await User.findById(userId).session(session);
    if (!user) refuse('Utilisateur non trouvé', undefined, 404);
    if (!isActiveAccount(user)) refuse('Ce compte est désactivé');
    // Sans exception pour l'administrateur principal : on ne reprend une vacation que dans son propre centre
    if (!sameId(user.centerId, demand.centerId)) {
        refuse("Cette demande appartient à un autre centre", 'DEMAND_OTHER_CENTER', 403);
    }

    await assertDemandNotPast(demand);
    const day = demand.posterShift.day;
    // TEMPORARY(teamless-accept): sans équipe ce jour-là, on peut quand même accepter un remplacement (en attendant une
    // fonctionnalité à venir ; avant : refus `ACCEPTER_WITHOUT_TEAM`). Une permutation exige toujours une vacation à céder.
    // Une équipe assignée ensuite sur ce jour retire l'accepteur, comme tout changement de planning
    if (await hasOpenDemandOn(userId, day, { session })) refuse('Vous avez déjà une demande ouverte ce jour');

    await assertDemandStillValid(demand, day, session);

    const [accepterDay] = await computeUserShifts([day], userId);
    if (!isSwitch) return { user, day, accepterDay, swap: null, pointsEarned: demand.points ?? 0 };

    // Une vacation cédée reste affichée barrée : seule une vacation réellement travaillée peut être échangée
    if (!holdsWorkShift(accepterDay)) refuse("Vous n'avez pas de vacation à échanger ce jour-là");
    const { shift, team } = accepterDay.shiftData;
    const offer = demand.acceptedSwitches.find((accepted) => sameId(accepted.shift, idOf(shift)));
    if (!offer) refuse("Votre vacation n'est pas acceptée pour cet échange");

    return { user, day, accepterDay, swap: { shift, team }, pointsEarned: offer.points ?? 0 };
}

/** Les codes des règles de travail (compatibility.rules.js). `alreadyWorking` n'en est pas : il a son propre avertissement */
const WORK_RULE_MESSAGES = {
    insufficientRest: 'Repos insuffisant entre deux vacations (11 h)',
    '35limit': 'Pas de repos continu de 35 h sur 7 jours glissants',
    '48hLimit': 'Plus de 48 h de travail sur 7 jours glissants',
    consecutiveDaysLimit: 'Plus de 5 jours de travail consécutifs',
    nightControlRestLimit: 'Repos insuffisant après un contrôle de nuit (12 h)',
    consecutiveNightLimit: 'Plus de 2 nuits consécutives',
    restAfterTwoNightsLimit: 'Repos insuffisant après deux nuits (48 h)',
};

const POPULATE_FOR_RULES = [
    { path: 'posterShift.shift', populate: { path: 'variations' } },
    { path: 'posterShift.selectedVariation' },
    { path: 'acceptedSwitches.shift' },
];

/**
 * Ce qu'il faut signaler à celui qui accepte, après `assertCanAccept`.
 * @param {string} demandId
 * @param {string} userId
 * @param {{ user: Object, day: string, accepterDay: Object, swap: Object|null, pointsEarned: number }} context - le résultat de
 *   `assertCanAccept`
 * @returns {Promise<Array<{ code: string, message: string }>>}
 */
export async function acceptanceWarnings (demandId, userId, { user, day, accepterDay, swap, pointsEarned }) {
    const warnings = [];

    // En permutation la vacation tenue est celle qu'on cède. En remplacement, le calendrier ne montre qu'une vacation par jour
    if (!swap && holdsWorkShift(accepterDay)) {
        warnings.push({
            code: 'accepterAlreadyWorking',
            message: 'Vous travaillez déjà ce jour-là : la vacation reprise remplacera la vôtre dans votre calendrier',
        });
    }
    // Les points déjà acquis ; les transferts encore à venir ne sont pas comptés dans le solde
    if (pointsEarned > 0 && user.points + pointsEarned > ACCEPT_POINTS_WARNING_THRESHOLD) {
        warnings.push({ code: 'accepterPoints', message: `Vous avez déjà ${user.points} points, êtes-vous sûr ?` });
    }

    // Les remplacements ont leurs propres entrées : seules les affectations posées à la main sont concernées
    const assigned = await Assignment.exists({ userId, date: day, active: true, subType: { $ne: 'substitution' } });
    if (assigned) {
        warnings.push({ code: 'accepterAssignment', message: 'Une entrée est posée sur ce jour (congé, formation...) : elle sera désactivée' });
    }
    if (accepterDay.presence === 'released') {
        warnings.push({ code: 'accepterReleased', message: 'Vous avez noté une absence ce jour' });
    }
    if (accepterDay.presence === 'unconfirmed') {
        warnings.push({ code: 'accepterOptionalDay', message: "Vous n'avez pas confirmé votre présence / absence pour ce jour optionnel" });
    }

    // Les règles ne voient qu'une vacation par jour : près d'un jour qui en porte deux, leur silence ne prouve rien
    const around = Array.from({ length: 2 * SHIFT_MAP_DAY_RADIUS + 1 }, (_, index) =>
        Temporal.PlainDate.from(day).add({ days: index - SHIFT_MAP_DAY_RADIUS }).toString());
    const unclear = (await computeUserShifts(around, userId)).filter((result) => result.concurrentShifts.length);
    if (unclear.length) {
        warnings.push({
            code: 'concurrentShiftsNearby',
            message: `Le contrôle des règles de travail peut être incomplet : deux vacations le ${unclear.map((result) => formatDateFr(result.date, { short: true })).join(', le ')}`,
        });
    }

    const demand = await Demand.findById(demandId).populate(POPULATE_FOR_RULES);
    const shiftsMap = await generateMapFromDemands([demand], userId);
    const { limit } = await categorize(demand, shiftsMap, { timeZone: await getCenterTimeZone(demand.centerId) });
    for (const code of new Set(limit)) {
        if (WORK_RULE_MESSAGES[code]) warnings.push({ code, message: WORK_RULE_MESSAGES[code] });
    }

    return warnings;
}
