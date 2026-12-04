// Mise à niveau unique d'une base écrite par la version publiée précédente (voir scripts/upgradeFromV1.js).
// La logique est ici pour être testée sans lancer le script (test/upgradeFromV1.db.test.js).
import mongoose from 'mongoose';
import Demand from '../../models/Demand.js';
import { CalendarEntry } from '../../models/CalendarEntry.js';
import '../../models/Center.js';
import '../../models/Rotation.js';
import '../../models/Shift.js';
import '../../models/Team.js';
import '../../models/User.js';
import '../../models/Variation.js';
import { addSubstitutionEntries } from '../../services/calendarEntry/index.js';
import { computeUserShifts } from '../../services/planning/index.js';
import { posterDayOf } from '../../utils/dates/dayAccess.js';
import { inTransaction } from '../../utils/mongo.js';
import { idOf, sameId } from '../../utils/ids.js';

const MARKER_COLLECTION = 'upgrades';
const MARKER_ID = 'from-1.0';

const markers = () => mongoose.connection.db.collection(MARKER_COLLECTION);

/** Rotations supprimées qui portent encore des dates d'activation : l'ancienne version les ignorait, la nouvelle les lit (known issue #158) */
const findDeletedRotations = () => mongoose.connection.db.collection('rotations')
    .find(
        { deleted: true, $or: [{ 'activationDates.0': { $exists: true } }, { 'activationDays.0': { $exists: true } }] },
        { projection: { name: 1, centerId: 1, activationDates: 1, activationDays: 1 } },
    )
    .toArray();

/** Pourquoi une demande acceptée ne peut pas devenir des entrées de calendrier, ou `null` */
const anomalyOf = (demand) => {
    if (!demand.posterId || !demand.accepterId) return 'demandeur ou accepteur absent';
    if (!demand.centerId) return 'centre absent';
    if (!demand.posterShift?.shift || !demand.posterShift?.teamId) return 'vacation du demandeur incomplète (vacation ou équipe)';
    if (demand.accepterShift?.shift && !demand.accepterShift.teamId) return "vacation de l'accepteur sans équipe (permutation)";
    if (!posterDayOf(demand)) return 'jour absent';
    return null;
};

/**
 * Les demandes acceptées dont le planning de la nouvelle version ne sait rien (aucune entrée de calendrier), dans l'ordre de leur
 * création : c'est l'ordre dans lequel l'ancienne version les appliquait.
 */
const findAcceptedWithoutEntries = async () => {
    const accepted = await Demand.find({ status: 'accepted', deleted: false }).sort({ createdAt: 1, _id: 1 });
    const known = new Set((await CalendarEntry.collection.distinct('substitution.id', {
        'substitution.id': { $in: accepted.map((demand) => demand._id) },
    })).map(String));
    return accepted.filter((demand) => !known.has(String(demand._id)));
};

/** L'état de la base : ce que `applyUpgrade` ferait, sans rien écrire */
export async function analyseUpgrade () {
    const marker = await markers().findOne({ _id: MARKER_ID });
    const entryCount = await CalendarEntry.estimatedDocumentCount();
    const deletedRotations = await findDeletedRotations();
    const candidates = await findAcceptedWithoutEntries();
    const demands = candidates.filter((demand) => !anomalyOf(demand));
    const anomalies = candidates.filter(anomalyOf).map((demand) => ({ id: String(demand._id), reason: anomalyOf(demand) }));

    // La nouvelle version a-t-elle déjà servi sur cette base ? Les rotations qu'elle supprime doivent garder leurs dates.
    let refusal = null;
    if (marker?.status === 'done') refusal = `déjà mise à niveau le ${marker.doneAt.toISOString()}`;
    else if (!marker && entryCount > 0) {
        refusal = `la base contient déjà ${entryCount} entrée(s) de calendrier : la nouvelle version semble avoir servi`;
    }

    return { deletedRotations, demands, anomalies, refusal };
}

/** Les demandes précédentes du même jour dont `userId` a reçu la vacation `shiftId` */
const parentsOf = (previous, day, userId, shiftId) => previous.filter((parent) => posterDayOf(parent) === day && (
    (sameId(parent.accepterId, userId) && sameId(parent.posterShift.shift, shiftId))
    || (parent.accepterShift?.shift && sameId(parent.posterId, userId) && sameId(parent.accepterShift.shift, shiftId))
));

/**
 * Une chaîne (B reprend la vacation de A puis la cède à C) : l'annulation de la première doit emporter la seconde, comme pour les
 * demandes créées par la nouvelle version (`dependsOn`, et `acceptanceDependsOn` pour la dépendance née de l'acceptation).
 */
async function linkDependencies (demand, previous, { session }) {
    const day = posterDayOf(demand);
    const fromPublication = parentsOf(previous, day, demand.posterId, demand.posterShift.shift);
    const fromAcceptance = demand.accepterShift?.shift
        ? parentsOf(previous, day, demand.accepterId, demand.accepterShift.shift)
        : [];
    if (!fromPublication.length && !fromAcceptance.length) return;

    const ids = (list) => list.map((parent) => idOf(parent));
    await Demand.collection.updateOne({ _id: demand._id }, {
        $addToSet: {
            dependsOn: { $each: [...ids(fromPublication), ...ids(fromAcceptance)].map((id) => new mongoose.Types.ObjectId(String(id))) },
            acceptanceDependsOn: { $each: ids(fromAcceptance).map((id) => new mongoose.Types.ObjectId(String(id))) },
        },
    }, { session });
}

/** Le planning des deux personnes porte-t-il bien la demande ? */
async function isVisibleInPlanning (demand) {
    const day = posterDayOf(demand);
    for (const userId of [demand.posterId, demand.accepterId]) {
        const user = await mongoose.model('User').exists({ _id: userId });
        if (!user) continue;
        const [shift] = await computeUserShifts([day], userId);
        if (!shift.history?.some((step) => sameId(step.substitution?.demandId, demand._id))) return false;
    }
    return true;
}

/**
 * Applique la mise à niveau : retire les dates d'activation des rotations supprimées, puis crée les entrées de calendrier des demandes
 * acceptées (une transaction par demande : replica set nécessaire). Une exécution interrompue se relance ; une base mise à niveau est
 * refusée ensuite. `force` passe outre le refus : seules les entrées manquantes des demandes sont alors créées, les rotations supprimées
 * ne sont pas touchées.
 * @param {Object} [opts]
 * @param {boolean} [opts.force]
 * @returns {Promise<{ rotations: number, demands: number, anomalies: Object[], invisible: string[] }>}
 */
export async function applyUpgrade ({ force = false } = {}) {
    const { deletedRotations, demands, anomalies, refusal } = await analyseUpgrade();
    if (refusal && !force) throw new Error(`Mise à niveau refusée : ${refusal}`);

    await markers().updateOne({ _id: MARKER_ID }, { $setOnInsert: { startedAt: new Date() }, $set: { status: 'started' } }, { upsert: true });

    let rotations = 0;
    if (!refusal && deletedRotations.length) {
        const result = await mongoose.connection.db.collection('rotations').updateMany(
            { _id: { $in: deletedRotations.map((rotation) => rotation._id) } },
            { $set: { activationDates: [], activationDays: [] } },
        );
        rotations = result.modifiedCount;
    }

    const previous = [];
    for (const demand of demands) {
        await inTransaction(async (session) => {
            await addSubstitutionEntries(demand, { session });
            await linkDependencies(demand, previous, { session });
        });
        previous.push(demand);
    }

    const invisible = [];
    for (const demand of demands) {
        if (!(await isVisibleInPlanning(demand))) invisible.push(String(demand._id));
    }

    await markers().updateOne({ _id: MARKER_ID }, { $set: { status: 'done', doneAt: new Date() } });
    return { rotations, demands: demands.length, anomalies, invisible };
}
