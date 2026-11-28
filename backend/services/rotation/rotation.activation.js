import Rotation from '../../models/Rotation.js';
import { activationAt, activationTimelineOf } from './rotation.timeline.js';
import { activationDaysOf, dayFilter, dayInArrayFilter } from '../../utils/dates/dayAccess.js';
import { toDay } from '../../utils/dates/dayFields.js';
import { inTransaction } from '../../utils/mongo.js';
import { sameId } from '../../utils/ids.js';
import Demand from '../../models/Demand.js';
import Center from '../../models/Center.js';
import { Temporal } from '@js-temporal/polyfill';
import { toDateKey } from '../../utils/dates/dateKey.js';
import { AppError } from '../../error/AppError.js';
import { withdrawFromDemandWithSession, cancelDemandWithSession, findDependentDemands, CANCELLABLE_STATUSES } from '../demand/demand.cascade.js';
import { notifyDemandChanges } from '../email/demand/demand.changeNotifications.js';
import { notifyRotationChange } from '../email/email.rotationChange.js';



const updateActivationDate = async (action, rotationId, activationDate, confirmed = false) => {
    if (!['add', 'remove'].includes(action)) {
        throw new AppError(`Action invalide : ${action}. Utiliser 'add' ou 'remove'.`, 400);
    }

    const rotationToUpdate = await Rotation.findOne({ _id: rotationId, deleted: false });
    if (!rotationToUpdate) throw new AppError('Rotation not found.', 404);

    const centerId = rotationToUpdate.centerId;
    const targetDate = new Date(activationDate);
    const targetDay = toDay(targetDate);   // jumeau « jour » de targetDate : écrit en même temps

    const dateKey = toDateKey(activationDate);
    if (!dateKey || Number.isNaN(targetDate.getTime())) throw new AppError("Date d'activation invalide.", 400);

    // Le passé ne se modifie pas (ni ajout ni retrait) : seuls le jour courant et les jours futurs, selon le fuseau du centre
    const center = await Center.findById(centerId).select('timeZone').lean();
    const today = Temporal.Now.plainDateISO(center?.timeZone || 'Europe/Paris').toString();
    if (dateKey < today) {
        const message = action === 'add'
            ? "La date d'activation ne peut pas être dans le passé."
            : "Une date d'activation passée ne peut pas être supprimée : les plannings passés en dépendent.";
        throw new AppError(message, 400, 'ROTATION_ACTIVATION_DATE_PAST');
    }

    if (action === 'remove' && !activationDaysOf(rotationToUpdate).includes(dateKey)) {
        throw new AppError(`Aucune activation trouvée à la date ${dateKey}`, 404);
    }

    // Retirer une activation remet en vigueur la précédente : ce ne peut pas être un tour supprimé
    if (action === 'remove') {
        const previous = (await getOrderedActivationDates(centerId))
            .filter((activation) => toDay(activation.activationDate) < dateKey)
            .at(-1);
        if (previous && await Rotation.exists({ _id: previous.rotationId, deleted: true })) {
            throw new AppError('Cette date ne peut pas être supprimée : le tour de service précédent, qui reprendrait, a été supprimé.', 400, 'ROTATION_PREVIOUS_DELETED');
        }
    }

    // Une seule rotation peut être activée à une date donnée dans un centre : sinon la rotation active ce jour-là est ambiguë
    if (action === 'add') {
        const sameDate = await Rotation.exists({ centerId, deleted: false, ...dayInArrayFilter('activationDays', 'activationDates', dateKey) });
        if (sameDate) {
            throw new AppError('Une rotation est déjà activée à cette date dans ce centre.', 400, 'ROTATION_ACTIVATION_DATE_TAKEN');
        }
    }

    // --- PREVIEW PATH ---
    if (!confirmed) {
        const existingActivations = await getOrderedActivationDates(centerId);
        const simulatedList = simulateActivationChange(existingActivations, action, rotationId, targetDate);
        const { cleanedList } = removeSuccessiveRepetitions(simulatedList);
        const changes = findChangedPeriods(existingActivations, cleanedList);

        if (changes.length === 0) {
            return { needsApproval: false, changes: [], message: 'Cette action n\'entraîne aucun changement' };
        }

        await Promise.all(changes.map(async (change) => {
            const demands = await getDemandsToConvert(change, centerId);
            change.demandsToConvert = demands.map(d => d._id);
            change.demandsCount = demands.length;
            change.simulation = await simulateChangeOutcome(change, demands);
        }));

        const totalDemands = changes.reduce((sum, c) => sum + c.demandsCount, 0);
        const totalCancelled = changes.reduce((sum, c) => sum + c.simulation.toCancel.length, 0);

        let message = `Cette ${action === 'add' ? 'activation' : 'suppression'} affectera ${totalDemands} demande(s)`;
        if (totalCancelled > 0) message += `, dont ${totalCancelled} seront annulée(s) automatiquement`;

        return { needsApproval: true, changes, message };
    }
    // --- CONFIRM PATH ---
    try {
        let outcome;
        let notifications;
        await inTransaction(async (session) => {
            // Recréé à chaque tentative de la transaction : une tentative rejouée ne double pas les notifications
            notifications = { cancelled: [], withdrawn: [] };
            const beforeList = await getOrderedActivationDates(centerId, session);

            const mongoOp = action === 'add'
                ? { $push: { activationDates: targetDate, activationDays: targetDay } }
                : { $pull: { activationDates: targetDate, activationDays: targetDay } };

            const updatedRotation = await Rotation.findByIdAndUpdate(
                rotationId, mongoOp, { new: true, session }
            );

            const afterList = await getOrderedActivationDates(centerId, session);
            const { cleanedList, repetitionToRemove } = removeSuccessiveRepetitions(afterList);
            const changes = findChangedPeriods(beforeList, cleanedList);

            const repetitionsRemoved = await removeRepetitionsInDb(repetitionToRemove, session);

            let message = changes.length === 0
                ? 'Cette action n\'entraîne aucun changement'
                : (action === 'add' ? 'Date d\'activation ajoutée' : 'Date d\'activation supprimée');

            if (repetitionsRemoved > 0) {
                message += ` (${repetitionsRemoved} répétitions successives supprimées)`;
            }
            if (changes.length > 0) {
                message = await handleChanges(changes, centerId, message, session, notifications);
            }

            outcome = { rotation: updatedRotation, message, changes };
        });

        // Après le commit uniquement : prévenir les agents dont la demande a été annulée ou l'accepteur retiré
        notifyDemandChanges({
            cancelledIds: notifications.cancelled,
            withdrawn: notifications.withdrawn,
        });

        // Une activation ajoutée qui change le tour en vigueur : les utilisateurs du centre sont prévenus (sans faire attendre la réponse)
        const startsAt = action === 'add'
            ? outcome.changes.find((change) => toDay(change.from) === targetDay && sameId(change.newRule, rotationId))
            : null;
        if (startsAt) {
            notifyRotationChange({
                centerId,
                rotationId,
                previousRotationId: startsAt.oldRule,
                day: targetDay,
                demandsAffected: notifications.cancelled.length + notifications.withdrawn.length > 0,
            });
        }
        return outcome;
    }
    catch (err) {
        console.error('Erreur lors de la mise à jour de la date d\'activation:', err);
        throw err;
    }
};

const evaluatePosterShift = (demand, oldRotation, newRotation) => {
    if (!demand.posterShift?.shift) return { verdict: null };
    const index = oldRotation.days.findIndex(d => sameId(d._id, demand.posterShift.shift._id));
    if (index === -1) return { verdict: 'cancel', reason: 'poster_shift_no_match' };
    const newShift = newRotation.days[index];
    return newShift.type === 'rest'
        ? { verdict: 'cancel', reason: 'poster_shift_became_rest' }
        : { verdict: 'modify', data: { newShiftId: newShift._id } };
};

const evaluateAccepterShift = (demand, oldRotation, newRotation) => {
    if (!['switch', 'hybrid'].includes(demand.type) || !demand.accepterShift?.shift) return { verdict: null };
    const index = oldRotation.days.findIndex(d => sameId(d._id, demand.accepterShift.shift._id));
    if (index === -1) return { verdict: 'cancel', reason: 'accepter_shift_no_match' };
    const newShift = newRotation.days[index];
    return newShift.type === 'rest'
        ? { verdict: 'reopen' }
        : { verdict: 'modify', data: { newShiftId: newShift._id } };
};

const evaluateAcceptedSwitches = (demand, oldRotation, newRotation) => {
    if (!demand.acceptedSwitches?.length) return { verdict: null };

    const validSwitches = demand.acceptedSwitches.reduce((acc, switchItem) => {
        const index = oldRotation.days.findIndex(d => sameId(d._id, switchItem.shift._id));
        if (index !== -1 && newRotation.days[index].type !== 'rest') {
            acc.push({ shift: newRotation.days[index]._id, points: switchItem.points });
        }
        return acc;
    }, []);

    if (validSwitches.length === demand.acceptedSwitches.length) return { verdict: null }; // rien de changé
    if (validSwitches.length > 0) return { verdict: 'modify', data: { validSwitches } };

    return demand.type === 'switch'
        ? { verdict: 'cancel', reason: 'no_valid_switch_remaining' }
        : { verdict: 'modify', data: { validSwitches: [], downgradeToSubstitution: true } }; // hybrid → substitution
};

const evaluateDemand = (demand, oldRotation, newRotation) => ({
    poster: evaluatePosterShift(demand, oldRotation, newRotation),
    accepter: evaluateAccepterShift(demand, oldRotation, newRotation),
    switches: evaluateAcceptedSwitches(demand, oldRotation, newRotation),
});

/** Simule le sort des demandes pour un seul changement de période */
const simulateChangeOutcome = async (change, demands) => {
    if (!change.oldRule || !change.newRule) {
        return buildCancelAllSimulation(demands, 'no_target_rotation');
    }

    const [oldRotation, newRotation] = await Promise.all([
        Rotation.findById(change.oldRule).populate('days'),
        Rotation.findById(change.newRule).populate('days'),
    ]);

    const oldDaysCount = oldRotation?.days?.length || 0;
    const newDaysCount = newRotation?.days?.length || 0;

    if (!newRotation || oldDaysCount !== newDaysCount) {
        return buildCancelAllSimulation(demands, 'rotation_structure_mismatch');
    }

    const populatedDemands = await Demand.populate(demands, [
        { path: 'acceptedSwitches.shift' },
        { path: 'posterShift.shift' },
        { path: 'accepterShift.shift' },
    ]);

    return withCascade(simulateDemandConversion(populatedDemands, oldRotation, newRotation));
};

/** Ce que la cascade ajoute : ce qui dépend d'une demande annulée ou rouverte est annulé, quel que soit son propre sort */
const withCascade = async (simulation) => {
    const dependents = await findDependentDemands([...simulation.toCancel, ...simulation.toReopen].map((entry) => entry.demandId));
    const lost = new Set(dependents.map((demand) => String(demand._id)));
    const remaining = (entries) => entries.filter((entry) => !lost.has(String(entry.demandId)));
    const cancelled = new Set(simulation.toCancel.map((entry) => String(entry.demandId)));

    return {
        toCancel: [...simulation.toCancel, ...dependents
            .filter((demand) => !cancelled.has(String(demand._id)))
            .map((demand) => ({ demandId: demand._id, reason: 'depends_on_cancelled_demand' }))],
        toReopen: remaining(simulation.toReopen),
        toConvert: remaining(simulation.toConvert),
        unaffected: remaining(simulation.unaffected),
    };
};

/** Simulation "tout annulé" — même règle que handleChanges quand aucune conversion n'est possible */
const buildCancelAllSimulation = (demands, reason) => ({
    toCancel: demands.map(d => ({ demandId: d._id, reason })),
    toReopen: [],
    toConvert: [],
    unaffected: [],
});


/**
 * Simule (sans écrire en base) le sort de chaque demande si la conversion était appliquée.
 * Reproduit la logique de convertCenterDemands en lecture seule.
 */
const simulateDemandConversion = (populatedDemands, oldRotation, newRotation) => {
    const result = { toCancel: [], toReopen: [], toConvert: [], unaffected: [] };

    for (const demand of populatedDemands) {
        const { poster, accepter, switches } = evaluateDemand(demand, oldRotation, newRotation);
        const cancelled = [poster, accepter, switches].find(o => o.verdict === 'cancel');

        const bucket = cancelled ? 'toCancel'
            : accepter.verdict === 'reopen' ? 'toReopen'
                : [poster, accepter, switches].some(o => o.verdict === 'modify') ? 'toConvert'
                    : 'unaffected';

        result[bucket].push(cancelled ? { demandId: demand._id, reason: cancelled.reason } : { demandId: demand._id });
    }

    return result;
};

const handleChanges = async (changes, centerId, message, session = null, notifications = { cancelled: [], withdrawn: [] }) => {
    try {
        // Séquentiel : une transaction MongoDB n'accepte pas d'opérations en parallèle sur la même session
        for (const change of changes) {
            if (!change.oldRule && !change.newRule) {
                throw new AppError('Aucune rotation trouvée pour le changement.', 404);
            }
            const oldRotation = await Rotation.findById(change.oldRule).session(session).populate('days');
            const newRotation = await Rotation.findById(change.newRule).session(session).populate('days');
            const demandsToConvert = await getDemandsToConvert(change, centerId, session);

            const oldRotationDaysCount = oldRotation?.days?.length || 0;
            const newRotationDaysCount = newRotation?.days?.length || 0;

            if (oldRotationDaysCount !== newRotationDaysCount || !newRotation) {
                const cancelledCount = await systemCancelDemands(demandsToConvert, session, notifications);
                message += ' - ' + cancelledCount + ' demandes annulées';
            } else {
                const result = await convertCenterDemands(demandsToConvert, oldRotation, newRotation, session, notifications);
                if (result.converted > 0) {
                    message += ' - ' + result.converted + ' demandes converties';
                }
                if (result.cancelled > 0) {
                    message += ' - ' + result.cancelled + ' demandes annulées';
                }
            }
        }
        return message;
    } catch (err) {
        console.error('Erreur lors de la gestion du changement:', err);
        throw err;
    }
};




/** Les demandes, chacune après celles de la liste dont elle dépend (la plus ancienne n'est pas toujours la parente) */
const parentsFirst = (demands) => {
    const byId = new Map(demands.map((demand) => [String(demand._id), demand]));
    const ordered = new Set();
    const visited = new Set();
    const visit = (demand) => {
        if (visited.has(demand)) return;
        visited.add(demand);
        for (const parentId of demand.dependsOn ?? []) {
            const parent = byId.get(String(parentId));
            if (parent) visit(parent);
        }
        ordered.add(demand);
    };
    demands.forEach(visit);
    return [...ordered];
};

/**
 * Convertit les demandes pour une nouvelle rotation
 * @param {Array} demandsToConvert - Les demandes à convertir
 * @param {string} oldRotationId - ID de l'ancienne rotation
 * @param {string} newRotationId - ID de la nouvelle rotation
 * @returns {Promise<{ converted: number, cancelled: number }>}
 */
const convertCenterDemands = async (demandsToConvert, oldRotation, newRotation, session = null, notifications = { cancelled: [], withdrawn: [] }) => {
    try {
        if (!oldRotation || !newRotation) {
            throw new AppError('Rotation introuvable.', 404);
        }

        let cancelledDemands = 0;
        let convertedDemands = 0;

        // Les parentes d'abord : ce que leur cascade annule est connu avant d'y arriver
        for (const demand of parentsFirst(demandsToConvert)) {
            // Lue à son tour : une demande traitée plus tôt a pu annuler celle-ci par cascade, elle n'a alors plus rien à convertir
            const populatedDemand = await Demand.findOne({ _id: demand._id, status: { $in: CANCELLABLE_STATUSES } })
                .session(session)
                .populate('acceptedSwitches.shift')
                .populate('posterShift.shift')
                .populate('accepterShift.shift');
            if (!populatedDemand) continue;

            const { poster, accepter, switches } = evaluateDemand(populatedDemand, oldRotation, newRotation);
            const cancelled = [poster, accepter, switches].find(o => o.verdict === 'cancel');

            if (cancelled) {
                // Les erreurs remontent : la transaction est annulée et l'appelant est prévenu
                const cascadeCancelled = [];
                await cancelDemandWithSession(populatedDemand._id, { session, reason: "system-cancelled", cancelledDemands: cascadeCancelled });
                notifications.cancelled.push(...cascadeCancelled.map((r) => r._id));
                console.log(`✅ [${populatedDemand._id}] Demande annulée (${cancelled.reason})`);
                cancelledDemands += cascadeCancelled.length;
                continue;
            }

            let demandModified = false;
            let demandReopened = false;
            let currentDemand = populatedDemand;

            if (accepter.verdict === 'reopen') {
                const cascadeCancelled = [];
                await withdrawFromDemandWithSession(populatedDemand._id, populatedDemand.accepterId, { session, reason: 'system-cancelled', cancelledDemands: cascadeCancelled });
                notifications.withdrawn.push({ demandId: populatedDemand._id, accepterId: populatedDemand.accepterId });
                notifications.cancelled.push(...cascadeCancelled.map((r) => r._id));
                cancelledDemands += cascadeCancelled.length;
                console.log(`✅ [${populatedDemand._id}] Demande réouverte (accepter shift est maintenant un repos)`);
                demandReopened = true;
                // Le retrait a sauvegardé la demande : on la relit pour ne pas écraser son état avec une copie périmée
                currentDemand = await Demand.findById(populatedDemand._id)
                    .session(session)
                    .populate('acceptedSwitches.shift')
                    .populate('posterShift.shift')
                    .populate('accepterShift.shift');
            } else if (accepter.verdict === 'modify') {
                currentDemand.accepterShift.shift = accepter.data.newShiftId;
                demandModified = true;
            }

            if (poster.verdict === 'modify') {
                currentDemand.posterShift.shift = poster.data.newShiftId;
                demandModified = true;
            }

            if (switches.verdict === 'modify') {
                currentDemand.acceptedSwitches = switches.data.validSwitches;
                if (switches.data.downgradeToSubstitution) {
                    currentDemand.type = 'substitution';
                    console.log(`✅ [${currentDemand._id}] Demande convertie en substitution (hybride sans option valide)`);
                }
                demandModified = true;
            }

            if (demandModified || demandReopened) {
                if (demandModified) await currentDemand.save({ session });
                convertedDemands++;
                console.log(`✅ [${populatedDemand._id}] Demande convertie avec succès`);
            }
        }

        return { converted: convertedDemands, cancelled: cancelledDemands };
    } catch (err) {
        console.error('Erreur lors de la conversion des demandes:', err);
        throw err;
    }
};

  


/**
 * Nettoie les répétitions et applique les suppressions en base
 * @param {Array<Object>} repetitionToRemove
 * @param {Object} session - Session de transaction MongoDB
 * @returns {number} Nombre de répétitions supprimées
 */
const removeRepetitionsInDb = async (repetitionToRemove, session = null) => {
    let removedCount = 0;
    for (const repetition of repetitionToRemove) {
        await Rotation.findByIdAndUpdate(
            repetition.rotationId,
            { $pull: { activationDates: repetition.activationDate, activationDays: toDay(repetition.activationDate) } },
            { new: true, session }
        );
        removedCount++;
    }
    return removedCount;
};

const simulateActivationChange = (existingActivations, action, rotationId, targetDate) => {
    const list = [...existingActivations];
    if (action === 'add') {
        const insertIndex = list.findIndex(a => new Date(a.activationDate) > targetDate);
        list.splice(insertIndex === -1 ? list.length : insertIndex, 0, { rotationId, activationDate: targetDate });
    } else {
        const removeIndex = list.findIndex(a => new Date(a.activationDate).getTime() === targetDate.getTime());
        if (removeIndex !== -1) list.splice(removeIndex, 1);
    }
    return list;
};


const getDemandsToConvert = async (change, centerId, session = null) => {
    // Période [from, to[ en jours : borne basse incluse, borne haute exclue
    const bounds = {};
    if (change.from) bounds.gte = toDay(change.from);
    if (change.to) bounds.lt = toDay(change.to);

    return Demand.find({
        centerId,
        status: { $in: ['open', 'accepted'] },
        deleted: false,
        ...dayFilter('posterShift.day', 'posterShift.date', bounds)
    }).session(session);
};

/**
 * Annule les demandes avec le même nettoyage qu'une annulation normale : cascade sur les demandes dépendantes,
 * transactions de points en attente annulées, entrées de calendrier de substitution désactivées.
 * @returns {Promise<number>} nombre de demandes annulées (cascade comprise)
 */
const systemCancelDemands = async (demands, session, notifications = { cancelled: [], withdrawn: [] }) => {
    const visited = new Set();
    const cascadeCancelled = [];

    for (const demand of demands) {
        await cancelDemandWithSession(demand._id, { session, visited, cancelledDemands: cascadeCancelled, reason: 'system-cancelled' });
    }

    notifications.cancelled.push(...cascadeCancelled.map((r) => r._id));
    return cascadeCancelled.length;
};



/**
 * Obtient une liste ordonnée des dates d'activation successives avec les rotations correspondantes
 * @param {string} centerId - ID du centre (optionnel, si non fourni, retourne toutes les rotations)
 * @returns {Array} Liste ordonnée des activations avec rotation et date
 */
const getOrderedActivationDates = async (centerId, session = null) => {
    // Tours supprimés compris : ils font partie de la chronologie passée
    const rotations = await Rotation.find({ centerId }).select('activationDates activationDays').session(session).lean();

    return activationTimelineOf(rotations).map(({ rotation, day }) => ({
        _id: rotation._id,
        rotationId: rotation._id,
        activationDate: new Date(day),   // YYYY-MM-DD = minuit UTC
    }));
};




const removeSuccessiveRepetitions = (orderedList) => {
    if (orderedList.length < 2) return { cleanedList: [...orderedList], repetitionToRemove: [] };

    const repetitionToRemove = [];
    const cleanedList = orderedList.reduce((acc, curr, i) => {
        const prev = acc[acc.length - 1];
        if (prev && sameId(prev.rotationId, curr.rotationId)) {
            repetitionToRemove.push(curr);
            return acc;
        }
        return [...acc, curr];
    }, []);

    return { cleanedList, repetitionToRemove };
};


function findChangedPeriods (before, after) {
    // Convert to sorted timelines
    const allDates = Array.from(
        new Set([...before, ...after].map(a => a.activationDate))
    ).sort((a, b) => new Date(a) - new Date(b));

    const parseDate = d => new Date(d);

    // Les listes (réelles ou simulées) sous la forme de la chronologie partagée, pour appliquer la règle de rotation.timeline.js
    const asTimeline = (list) => list
        .map((a) => ({ rotationId: a.rotationId, day: toDay(parseDate(a.activationDate)) }))
        .sort((first, second) => first.day.localeCompare(second.day));
    const beforeTimeline = asTimeline(before);
    const afterTimeline = asTimeline(after);
    const getActiveRule = (timeline, date) => activationAt(timeline, toDay(date))?.rotationId ?? null;

    const changes = [];
    for (let i = 0; i < allDates.length; i++) {
        const from = parseDate(allDates[i]);
        const to = allDates[i + 1] ? parseDate(allDates[i + 1]) : null;

        const oldRule = getActiveRule(beforeTimeline, from);
        const newRule = getActiveRule(afterTimeline, from);

        if (oldRule?.toString() !== newRule?.toString()) {
            changes.push({ from, to, oldRule, newRule });
        }
    }

    console.log('changes', changes);
    return changes;
}




export { findChangedPeriods, removeRepetitionsInDb, updateActivationDate, convertCenterDemands };
