import Rotation from '../../models/Rotation.js';
import Demand from '../../models/Demand.js';
import { activationAt, activationTimelineOf } from './rotation.timeline.js';
import { activationDaysOf, dayFilter, dayInArrayFilter } from '../../utils/dates/dayAccess.js';
import { toPlainDate, toMongoDate, todayIn } from '../../utils/dates/plainDate.js';
import { inTransaction } from '../../utils/mongo.js';
import { sameId } from '../../utils/ids.js';
import { AppError } from '../../error/AppError.js';
import { getCenterTimeZone } from '../center/center.timezone.js';
import { withdrawFromDemandWithSession, cancelDemandWithSession, findDependentDemands, CANCELLABLE_STATUSES } from '../demand/demand.cascade.js';
import { notifyDemandChanges } from '../email/demand/demand.changeNotifications.js';
import { notifyRotationChange, notifyRotationRetraction } from '../email/email.rotationChange.js';
import { describeImpactedDemand, attachCancelledTransfers } from '../user/user.sanitizePeriod.js';

/**
 * Ajout et retrait d'une date d'activation : quelles périodes changent de tour (chronologie), ce que ce changement fait des demandes
 * de ces périodes (`evaluateDemand`, la même règle pour l'aperçu et l'application), puis l'aperçu ou l'application.
 * Un jour est une clé YYYY-MM-DD (elles se comparent comme les jours) ; une activation : `{ rotationId, day }`.
 */

const NO_CHANGE = 'Cette action n\'entraîne aucun changement';
const SHIFT_PATHS = ['acceptedSwitches.shift', 'posterShift.shift', 'accepterShift.shift'].map((path) => ({ path }));
const byDay = (first, second) => first.day.localeCompare(second.day);

/** Les deux champs qui enregistrent une activation d'un jour */
// TEMPORARY(day-fields): `activationDates` (ancien champ Date) s'écrit avec son jumeau jusqu'à la bascule ; seul `activationDays` restera.
const activationFields = (day) => ({ activationDates: toMongoDate(toPlainDate(day)), activationDays: day });

// ── Chronologie des activations ─────────────────────────────────────────────

/** Les activations du centre, de la plus ancienne à la plus récente. Tours supprimés compris : ils font partie du passé */
const getOrderedActivationDates = async (centerId, session = null) => {
    const rotations = await Rotation.find({ centerId }).select('activationDates activationDays').session(session).lean();
    return activationTimelineOf(rotations).map(({ rotation, day }) => ({ rotationId: rotation._id, day }));
};

/** La chronologie telle que l'action la laisserait, sans rien écrire */
const simulateActivationChange = (activations, action, rotationId, day) => {
    if (action === 'add') return [...activations, { rotationId, day }].toSorted(byDay);
    const index = activations.findIndex((activation) => activation.day === day);
    return index === -1 ? activations : activations.toSpliced(index, 1);
};

/** Réactiver le tour déjà en vigueur ne change rien : ces activations sont à retirer */
const removeSuccessiveRepetitions = (activations) => {
    const cleanedList = [];
    const repetitionToRemove = [];
    for (const activation of activations) {
        const isRepetition = sameId(cleanedList.at(-1)?.rotationId, activation.rotationId);
        (isRepetition ? repetitionToRemove : cleanedList).push(activation);
    }
    return { cleanedList, repetitionToRemove };
};

/** Les périodes `[from, to[` dont le tour en vigueur diffère entre deux chronologies (`to` nul : sans fin) */
function findChangedPeriods (before, after) {
    const [beforeTimeline, afterTimeline] = [before.toSorted(byDay), after.toSorted(byDay)];
    const days = [...new Set([...beforeTimeline, ...afterTimeline].map((a) => a.day))].sort();
    const ruleOn = (timeline, day) => activationAt(timeline, day)?.rotationId ?? null;

    return days
        .map((day, index) => ({
            from: day,
            to: days[index + 1] ?? null,
            oldRule: ruleOn(beforeTimeline, day),
            newRule: ruleOn(afterTimeline, day),
        }))
        .filter(({ oldRule, newRule }) => String(oldRule) !== String(newRule));
}

// ── Ce qu'un changement de tour fait des demandes ───────────────────────────

/** Les demandes encore en cours dont le jour tombe dans la période */
const getDemandsInPeriod = ({ from, to }, centerId, session = null) => Demand.find({
    centerId,
    status: { $in: CANCELLABLE_STATUSES },
    deleted: false,
    ...dayFilter('posterShift.day', 'posterShift.date', { gte: from, lt: to }),
}).session(session);

/** `[ancien, nouveau]` quand les demandes peuvent être converties (deux tours de même longueur) ; sinon null : toutes s'annulent */
const comparableRotations = async ({ oldRule, newRule }, session = null) => {
    if (!oldRule || !newRule) return null;
    const load = (id) => Rotation.findById(id).session(session).populate('days');
    const rotations = [await load(oldRule), await load(newRule)];   // l'une après l'autre : même session
    const [oldRotation, newRotation] = rotations;
    return oldRotation && newRotation && oldRotation.days.length === newRotation.days.length ? rotations : null;
};

/** Le sort d'une demande (vacations peuplées) quand l'ancien tour laisse la place au nouveau */
const evaluateDemand = (demand, [oldRotation, newRotation]) => {
    // La vacation de même rang dans le nouveau tour ; null si l'ancien ne contient pas celle de la demande
    const successorOf = (shift) => newRotation.days[oldRotation.days.findIndex((d) => sameId(d._id, shift._id))] ?? null;
    const isWorked = (shift) => Boolean(shift) && shift.type !== 'rest';

    // `undefined` : la demande n'a pas cette vacation
    const poster = demand.posterShift?.shift ? successorOf(demand.posterShift.shift) : undefined;
    const accepter = ['switch', 'hybrid'].includes(demand.type) && demand.accepterShift?.shift
        ? successorOf(demand.accepterShift.shift)
        : undefined;
    const offers = demand.acceptedSwitches ?? [];
    const keptOffers = offers.flatMap(({ shift, points }) => {
        const next = successorOf(shift);
        return isWorked(next) ? [{ shift: next._id, points }] : [];
    });
    // Chaque tour a ses propres vacations : une liste de même longueur change quand même d'ids
    const offersChanged = keptOffers.length !== offers.length
        || offers.some(({ shift }, index) => !sameId(shift, keptOffers[index].shift));

    const cancelReason = (poster === null && 'poster_shift_no_match')
        || (poster?.type === 'rest' && 'poster_shift_became_rest')
        || (accepter === null && 'accepter_shift_no_match')
        || (offers.length && !keptOffers.length && demand.type === 'switch' && 'no_valid_switch_remaining')
        || null;

    return {
        cancelReason,
        reopen: accepter?.type === 'rest',   // la vacation cédée par l'accepteur devient un repos : il est retiré
        posterShift: poster?._id,
        accepterShift: isWorked(accepter) ? accepter._id : undefined,
        // Les vacations acceptées suivent le nouveau tour (celles devenues repos disparaissent) ; sans aucune, une hybride devient
        // un remplacement
        switches: offersChanged ? keptOffers : null,
    };
};

const isModified = (verdict) => Boolean(verdict.posterShift || verdict.accepterShift || verdict.switches);

// ── Aperçu ──────────────────────────────────────────────────────────────────
// Une « issue » : `{ demandId, action: 'cancel' | 'withdraw' | 'convert', reason, lostSwitches?, becomesSubstitution? }`

const ACTIONS = ['cancel', 'withdraw', 'convert'];   // l'ordre dans lequel la confirmation les montre

/** Ce qu'une demande gardée perd de ses possibilités d'échange : `{}` quand rien */
const exchangeLosses = (demand, { switches }) => {
    const lost = switches ? demand.acceptedSwitches.length - switches.length : 0;
    if (!lost) return {};
    return { lostSwitches: lost, ...(!switches.length && { becomesSubstitution: true }) };
};

/** Ce que le changement ferait d'une demande (vacations peuplées), sans rien écrire ; `null` si elle reste telle quelle */
const outcomeOf = (demand, change, rotations) => {
    const outcome = (action, reason = null, losses = {}) => ({ demandId: demand._id, action, reason, ...losses });
    if (!rotations) {
        return outcome('cancel', change.oldRule && change.newRule ? 'rotation_structure_mismatch' : 'no_target_rotation');
    }
    const verdict = evaluateDemand(demand, rotations);
    if (verdict.cancelReason) return outcome('cancel', verdict.cancelReason);
    if (verdict.reopen) return outcome('withdraw', 'accepter_shift_became_rest', exchangeLosses(demand, verdict));
    return isModified(verdict) ? outcome('convert', null, exchangeLosses(demand, verdict)) : null;
};

/** Ce qui dépend d'une demande annulée ou rouverte est annulé par la cascade, quel que soit son propre sort */
const withCascade = async (outcomes) => {
    const byId = new Map(outcomes.map((outcome) => [String(outcome.demandId), outcome]));
    const roots = outcomes.filter((outcome) => outcome.action !== 'convert').map((outcome) => outcome.demandId);
    for (const { _id } of await findDependentDemands(roots)) {
        if (byId.get(String(_id))?.action === 'cancel') continue;   // annulée pour sa propre raison : on la garde
        byId.set(String(_id), { demandId: _id, action: 'cancel', reason: 'depends_on_cancelled_demand' });
    }
    return [...byId.values()];
};

/** Les issues décrites pour la confirmation (personnes, jour, transferts annulés), annulations d'abord */
const describeImpact = async (outcomes) => {
    const demands = await Demand.find({ _id: { $in: outcomes.map((outcome) => outcome.demandId) } })
        .populate([{ path: 'posterId', select: 'name lastName' }, { path: 'accepterId', select: 'name lastName' }]);
    const byId = new Map(demands.map((demand) => [String(demand._id), demand]));

    const impact = outcomes
        .toSorted((a, b) => ACTIONS.indexOf(a.action) - ACTIONS.indexOf(b.action))
        .map(({ demandId, action, ...details }) => ({
            ...describeImpactedDemand(byId.get(String(demandId)), action, details.reason === 'depends_on_cancelled_demand'),
            ...details,
        }));
    await attachCancelledTransfers(impact.filter((item) => item.action !== 'convert'));   // une demande convertie les garde
    return impact;
};

/** Une période changée avec son `impact`, et le nombre de demandes qui y tombent */
const previewChange = async (change, centerId) => {
    const demands = await Demand.populate(await getDemandsInPeriod(change, centerId), SHIFT_PATHS);
    const rotations = await comparableRotations(change);
    const outcomes = demands.map((demand) => outcomeOf(demand, change, rotations)).filter(Boolean);
    return { inPeriod: demands.length, change: { ...change, impact: await describeImpact(await withCascade(outcomes)) } };
};

const previewActivationChange = async (action, centerId, rotationId, day) => {
    const existing = await getOrderedActivationDates(centerId);
    const { cleanedList } = removeSuccessiveRepetitions(simulateActivationChange(existing, action, rotationId, day));
    const changes = findChangedPeriods(existing, cleanedList);
    if (!changes.length) return { needsApproval: false, changes, message: NO_CHANGE };

    const previews = await Promise.all(changes.map((change) => previewChange(change, centerId)));
    const total = previews.reduce((sum, preview) => sum + preview.inPeriod, 0);
    const cancelled = previews.flatMap((preview) => preview.change.impact).filter((item) => item.action === 'cancel').length;
    let message = `Cette ${action === 'add' ? 'activation' : 'suppression'} affectera ${total} demande(s)`;
    if (cancelled) message += `, dont ${cancelled} seront annulée(s) automatiquement`;

    return { needsApproval: true, changes: previews.map((preview) => preview.change), message };
};

// ── Application ─────────────────────────────────────────────────────────────
// `effects` réunit ce qui est à notifier après le commit : { cancelled: demandes annulées (cascade comprise), withdrawn }

/** Les demandes, chacune après celles de la liste dont elle dépend (la plus ancienne n'est pas toujours la parente) */
const parentsFirst = (demands) => {
    const byId = new Map(demands.map((demand) => [String(demand._id), demand]));
    const seen = new Set();
    const ordered = [];
    const visit = (demand) => {
        if (!demand || seen.has(demand)) return;
        seen.add(demand);
        demand.dependsOn?.forEach((parentId) => visit(byId.get(String(parentId))));
        ordered.push(demand);
    };
    demands.forEach(visit);
    return ordered;
};

/**
 * Convertit les demandes vers le nouveau tour (ou les annule, ou retire leur accepteur). Les erreurs remontent : la transaction est
 * annulée et l'appelant prévenu.
 * @returns {Promise<number>} nombre de demandes converties (les annulées sont dans `effects.cancelled`)
 */
const convertDemands = async (demands, rotations, session, effects) => {
    const read = (filter) => Demand.findOne(filter).session(session).populate(SHIFT_PATHS);
    const options = { session, reason: 'system-cancelled', cancelledDemands: effects.cancelled };
    let converted = 0;

    for (const { _id } of parentsFirst(demands)) {
        // Lue à son tour : une demande traitée plus tôt a pu annuler celle-ci par cascade, elle n'a alors plus rien à convertir
        let demand = await read({ _id, status: { $in: CANCELLABLE_STATUSES } });
        if (!demand) continue;
        const verdict = evaluateDemand(demand, rotations);

        if (verdict.cancelReason) {
            await cancelDemandWithSession(_id, options);
            console.log(`✅ [${_id}] Demande annulée (${verdict.cancelReason})`);
            continue;
        }
        if (!verdict.reopen && !isModified(verdict)) continue;

        if (verdict.reopen) {
            const { accepterId } = demand;
            await withdrawFromDemandWithSession(_id, accepterId, options);
            effects.withdrawn.push({ demandId: _id, accepterId });
            console.log(`✅ [${_id}] Demande réouverte (la vacation de l'accepteur est maintenant un repos)`);
            demand = await read({ _id });   // le retrait l'a enregistrée : ne pas écraser son état avec une copie périmée
        }
        if (isModified(verdict)) {
            if (verdict.posterShift) demand.posterShift.shift = verdict.posterShift;
            if (verdict.accepterShift) demand.accepterShift.shift = verdict.accepterShift;
            if (verdict.switches) {
                demand.acceptedSwitches = verdict.switches;
                if (!verdict.switches.length) demand.type = 'substitution';
            }
            await demand.save({ session });
        }
        converted++;
    }
    return converted;
};

/** Applique chaque période changée à ses demandes ; renvoie le résumé à ajouter au message */
const applyChanges = async (changes, centerId, session, effects) => {
    let summary = '';
    // Séquentiel : une transaction MongoDB n'accepte pas d'opérations en parallèle sur la même session
    for (const change of changes) {
        const demands = await getDemandsInPeriod(change, centerId, session);
        const rotations = await comparableRotations(change, session);
        const cancelledBefore = effects.cancelled.length;
        let converted = 0;

        if (rotations) {
            converted = await convertDemands(demands, rotations, session, effects);
        } else {
            // Même nettoyage qu'une annulation normale (cascade, transferts de points, entrées de calendrier)
            const visited = new Set();
            for (const demand of demands) {
                await cancelDemandWithSession(demand._id, { visited, session, cancelledDemands: effects.cancelled, reason: 'system-cancelled' });
            }
        }

        const cancelled = effects.cancelled.length - cancelledBefore;
        if (converted) summary += ` - ${converted} demandes converties`;
        if (cancelled || !rotations) summary += ` - ${cancelled} demandes annulées`;
    }
    return summary;
};

const applyActivationChange = async (action, centerId, rotationId, day) => {
    let effects;

    const outcome = await inTransaction(async (session) => {
        // Recréé à chaque tentative de la transaction : une tentative rejouée ne double pas les notifications
        effects = { cancelled: [], withdrawn: [] };
        const before = await getOrderedActivationDates(centerId, session);

        const operator = action === 'add' ? '$push' : '$pull';
        const rotation = await Rotation.findByIdAndUpdate(
            rotationId, { [operator]: activationFields(day) }, { new: true, session }
        );

        const { cleanedList, repetitionToRemove } = removeSuccessiveRepetitions(await getOrderedActivationDates(centerId, session));
        const changes = findChangedPeriods(before, cleanedList);
        for (const repetition of repetitionToRemove) {
            await Rotation.findByIdAndUpdate(repetition.rotationId, { $pull: activationFields(repetition.day) }, { session });
        }

        let message = !changes.length ? NO_CHANGE : `Date d'activation ${action === 'add' ? 'ajoutée' : 'supprimée'}`;
        if (repetitionToRemove.length) message += ` (${repetitionToRemove.length} répétitions successives supprimées)`;
        message += await applyChanges(changes, centerId, session, effects);

        return { rotation, message, changes };
    });

    // Après le commit uniquement : prévenir les agents dont la demande a été annulée ou l'accepteur retiré
    notifyDemandChanges({ cancelledIds: effects.cancelled.map((demand) => demand._id), withdrawn: effects.withdrawn });

    // Le tour en vigueur change à partir du jour touché : les utilisateurs du centre sont prévenus (sans faire attendre la réponse),
    // qu'un tour soit programmé ou qu'une activation déjà annoncée soit retirée
    const side = action === 'add' ? 'newRule' : 'oldRule';
    const startsAt = outcome.changes.find((change) => change.from === day && sameId(change[side], rotationId));
    if (startsAt) {
        const common = { centerId, rotationId, day, demandsAffected: effects.cancelled.length + effects.withdrawn.length > 0 };
        if (action === 'add') notifyRotationChange({ ...common, previousRotationId: startsAt.oldRule });
        else notifyRotationRetraction({ ...common, replacementRotationId: startsAt.newRule });
    }
    return outcome;
};

// ── Entrée ──────────────────────────────────────────────────────────────────

/** Refuse (AppError) ce qui ne peut pas être ajouté ou retiré */
const assertActivationChangeAllowed = async (action, rotation, day) => {
    const { centerId } = rotation;

    // Le passé ne se modifie pas (ni ajout ni retrait) : seuls le jour courant et les jours futurs, selon le fuseau du centre
    if (day < todayIn(await getCenterTimeZone(centerId)).toString()) {
        const message = action === 'add'
            ? "La date d'activation ne peut pas être dans le passé."
            : "Une date d'activation passée ne peut pas être supprimée : les plannings passés en dépendent.";
        throw new AppError(message, 400, 'ROTATION_ACTIVATION_DATE_PAST');
    }

    if (action === 'add') {
        // Une seule rotation peut être activée à une date donnée dans un centre : sinon la rotation active ce jour-là est ambiguë
        if (await Rotation.exists({ centerId, deleted: false, ...dayInArrayFilter('activationDays', 'activationDates', day) })) {
            throw new AppError('Une rotation est déjà activée à cette date dans ce centre.', 400, 'ROTATION_ACTIVATION_DATE_TAKEN');
        }
        return;
    }

    if (!activationDaysOf(rotation).includes(day)) {
        throw new AppError(`Aucune activation trouvée à la date ${day}`, 404);
    }
    // Retirer une activation remet en vigueur la précédente : ce ne peut pas être un tour supprimé
    const previous = (await getOrderedActivationDates(centerId)).findLast((activation) => activation.day < day);
    if (previous && await Rotation.exists({ _id: previous.rotationId, deleted: true })) {
        throw new AppError('Cette date ne peut pas être supprimée : le tour de service précédent, qui reprendrait, a été supprimé.', 400, 'ROTATION_PREVIOUS_DELETED');
    }
};

/** Sans `confirmed` : l'aperçu des périodes et des demandes touchées. Avec : le changement, en une transaction */
const updateActivationDate = async (action, rotationId, activationDate, confirmed = false) => {
    if (!['add', 'remove'].includes(action)) {
        throw new AppError(`Action invalide : ${action}. Utiliser 'add' ou 'remove'.`, 400);
    }
    const rotation = await Rotation.findOne({ _id: rotationId, deleted: false });
    if (!rotation) throw new AppError('Rotation not found.', 404);

    const day = toPlainDate(activationDate)?.toString();
    if (!day) throw new AppError("Date d'activation invalide.", 400);
    await assertActivationChangeAllowed(action, rotation, day);

    const change = confirmed ? applyActivationChange : previewActivationChange;
    return change(action, rotation.centerId, rotationId, day);
};

export { findChangedPeriods, updateActivationDate };
