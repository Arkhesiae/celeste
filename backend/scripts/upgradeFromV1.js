// Script à usage unique : à supprimer une fois la production mise à niveau.
/**
 * Mise à niveau d'une base écrite par la version publiée précédente, à lancer UNE fois, ancienne version arrêtée, avant que quiconque
 * n'utilise la nouvelle :
 *   1. les rotations supprimées perdent leurs dates d'activation (l'ancienne version les ignorait, la nouvelle les lit : #158) ;
 *   2. chaque demande acceptée reçoit les entrées de calendrier que la nouvelle version lit à sa place (#139).
 *
 * Usage (depuis backend/) :
 *   node scripts/upgradeFromV1.js                          dry-run : rien n'est écrit
 *   node scripts/upgradeFromV1.js --apply --confirm=<base> écrit, après une sauvegarde JSON des rotations (scripts/backups/)
 *   --force                                                base où la nouvelle version a déjà servi : crée seulement les entrées manquantes
 * Variable : MONGO_URI (comme le serveur ; .env chargé automatiquement). Replica set nécessaire pour --apply.
 * Faites une sauvegarde complète (mongodump) avant : le script ne sait pas revenir en arrière.
 */
import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';
import { posterDayOf } from '../utils/dates/dayAccess.js';
import { analyseUpgrade, applyUpgrade } from './lib/upgradeFromV1.js';

const args = new Map(process.argv.slice(2).map((a) => {
    const [k, v] = a.replace(/^--/, '').split('=');
    return [k, v ?? true];
}));
const APPLY = args.has('apply');
const FORCE = args.has('force');

const run = async () => {
    if (!process.env.MONGO_URI) throw new Error('MONGO_URI manquant');
    await mongoose.connect(process.env.MONGO_URI);
    const dbName = mongoose.connection.db.databaseName;
    console.log(`MISE À NIVEAU ${APPLY ? '(APPLY)' : "(dry-run : rien n'est écrit)"} - base « ${dbName} »\n`);

    const { deletedRotations, demands, anomalies, refusal } = await analyseUpgrade();

    console.log(`Rotations supprimées portant des dates d'activation : ${deletedRotations.length}`);
    for (const rotation of deletedRotations) console.log(`    ${rotation._id} « ${rotation.name} » (centre ${rotation.centerId})`);
    console.log(`Demandes acceptées sans entrées de calendrier : ${demands.length}`);
    for (const demand of demands) {
        console.log(`    ${demand._id} du ${posterDayOf(demand)} (${demand.accepterShift?.shift ? 'permutation' : 'remplacement'})`);
    }
    if (anomalies.length) {
        console.log(`Demandes acceptées IMPOSSIBLES à reprendre : ${anomalies.length} (à traiter à la main)`);
        for (const { id, reason } of anomalies) console.log(`    ! ${id} : ${reason}`);
    }
    if (refusal) console.log(`\n! ${refusal}${FORCE ? ' (--force : seules les entrées manquantes seront créées)' : ''}`);

    if (!APPLY) {
        console.log(`\nDry-run : relancer avec --apply --confirm=${dbName} pour écrire.`);
        return;
    }
    if (args.get('confirm') !== dbName) throw new Error(`--apply exige --confirm=${dbName} : rien n'a été écrit`);

    if (deletedRotations.length && !refusal) {
        const directory = path.resolve('scripts', 'backups');
        fs.mkdirSync(directory, { recursive: true });
        const file = path.join(directory, `upgrade-rotations-${new Date().toISOString().replace(/[:.]/g, '-')}.json`);
        fs.writeFileSync(file, JSON.stringify(deletedRotations, null, 2));
        console.log(`\nSauvegarde : ${file}`);
    }

    const result = await applyUpgrade({ force: FORCE });
    console.log(`\nFait : ${result.rotations} rotation(s) corrigée(s), ${result.demands} demande(s) reprise(s).`);
    if (result.invisible.length) {
        console.log(`! ${result.invisible.length} demande(s) reprise(s) mais absente(s) du planning : ${result.invisible.join(', ')}`);
    }
    if (result.invisible.length || result.anomalies.length) process.exitCode = 1;
};

run()
    .catch((err) => { console.error('Échec :', err.message); process.exitCode = 1; })
    .finally(() => mongoose.disconnect());
