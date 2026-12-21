import mongoose from 'mongoose';

/**
 * Anciens champs `Date` remplacés par un jour `YYYY-MM-DD` : ce qui reste en base, et leur retrait. Lit et écrit les collections
 * telles quelles : les schémas ne connaissent plus ces champs. `Team.cycleStartDate` n'en fait pas partie (encore lu).
 */

const filled = { $ne: null };
const FIELDS = [
    {
        name: 'rotations.activationDates', collection: 'rotations', unset: ['activationDates'],
        present: { activationDates: { $exists: true } },
        // Autant de jours que d'anciennes dates, sinon une activation serait perdue
        missing: { $expr: { $lt: [{ $size: { $ifNull: ['$activationDays', []] } }, { $size: { $ifNull: ['$activationDates', []] } }] } },
    },
    {
        name: 'centers.cycleAnchorDate', collection: 'centers', unset: ['cycleAnchorDate'],
        present: { cycleAnchorDate: { $exists: true } }, missing: { cycleAnchorDate: filled, cycleAnchorDay: null },
    },
    {
        name: 'users.personalData.birthDate', collection: 'users', unset: ['personalData.birthDate'],
        present: { 'personalData.birthDate': { $exists: true } },
        missing: { 'personalData.birthDate': filled, 'personalData.birthDay': null },
    },
    {
        name: 'users.teams.fromDate / toDate', collection: 'users', unset: ['teams.$[].fromDate', 'teams.$[].toDate'],
        present: { $or: [{ 'teams.fromDate': { $exists: true } }, { 'teams.toDate': { $exists: true } }] },
        missing: { $or: [{ teams: { $elemMatch: { fromDay: null } } }, { teams: { $elemMatch: { toDate: filled, toDay: null } } }] },
    },
    ...['posterShift', 'accepterShift'].map((shift) => ({
        name: `substitutions.${shift}.date`, collection: 'substitutions', unset: [`${shift}.date`],
        present: { [`${shift}.date`]: { $exists: true } }, missing: { [`${shift}.date`]: filled, [`${shift}.day`]: null },
    })),
];

/** Pour chaque ancien champ : combien de documents l'ont encore, et combien n'ont pas son jour (rien ne doit alors être retiré) */
export async function analyseOldDayFields () {
    const { db } = mongoose.connection;
    return Promise.all(FIELDS.map(async ({ name, collection, present, missing }) => ({
        name,
        present: await db.collection(collection).countDocuments(present),
        missing: await db.collection(collection).countDocuments(missing),
    })));
}

/** Retire les anciens champs. Refuse, avant toute écriture, si un seul jour manque. Peut être relancé sans risque */
export async function dropOldDayFields () {
    const incomplete = (await analyseOldDayFields()).filter(({ missing }) => missing > 0);
    if (incomplete.length) {
        throw new Error(`Jours manquants (${incomplete.map(({ name, missing }) => `${name} : ${missing}`).join(', ')}) : rien n'a été retiré`);
    }
    for (const { collection, present, unset } of FIELDS) {
        await mongoose.connection.db.collection(collection)
            .updateMany(present, { $unset: Object.fromEntries(unset.map((path) => [path, ''])) });
    }
}
