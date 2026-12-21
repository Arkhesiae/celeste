// Script à usage unique : à supprimer (avec lib/ et son test) une fois passé dans tous les environnements.
/**
 * Retire de la base les anciens champs `Date` remplacés par des jours `YYYY-MM-DD` (activationDates, fromDate / toDate,
 * birthDate, posterShift.date, accepterShift.date, cycleAnchorDate).
 *
 * À lancer APRÈS le déploiement de la version qui ne les lit plus, et après une sauvegarde (mongodump) : pas de retour arrière.
 *
 * Usage (depuis backend/) :
 *   node scripts/dropOldDayFields.js                          dry-run : rien n'est écrit
 *   node scripts/dropOldDayFields.js --apply --confirm=<base> écrit ; refuse si un document n'a pas son jour
 * Variable : MONGO_URI (comme le serveur ; .env chargé automatiquement).
 */
import 'dotenv/config';
import mongoose from 'mongoose';
import { analyseOldDayFields, dropOldDayFields } from './lib/dropOldDayFields.js';

const APPLY = process.argv.includes('--apply');

const report = async () => {
    for (const { name, present, missing } of await analyseOldDayFields()) {
        console.log(`- ${name} : ${present} document(s)${missing ? `, ${missing} SANS JOUR` : ''}`);
    }
};

const run = async () => {
    if (!process.env.MONGO_URI) throw new Error('MONGO_URI manquant');
    await mongoose.connect(process.env.MONGO_URI);
    const { databaseName } = mongoose.connection.db;
    console.log(`ANCIENS CHAMPS DATE ${APPLY ? '(APPLY)' : "(dry-run : rien n'est écrit)"} - base « ${databaseName} »`);
    await report();
    if (!APPLY) return;
    if (!process.argv.includes(`--confirm=${databaseName}`)) throw new Error(`--apply exige --confirm=${databaseName} : rien n'a été écrit`);
    await dropOldDayFields();
    console.log('Fait. Il reste :');
    await report();
};

run()
    .catch((err) => { console.error('Échec :', err.message); process.exitCode = 1; })
    .finally(() => mongoose.disconnect());
