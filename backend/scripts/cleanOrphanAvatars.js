/**
 * Supprime les avatars téléversés qu'aucun compte ne désigne (ceux d'avant le 2026-11-28, que rien ne supprimait).
 *
 * Prudent par construction : par défaut c'est un DRY-RUN, qui liste sans rien supprimer ; `--apply` exige
 * `--confirm=<nom de la base>`. Branché sur une mauvaise base, tous les fichiers paraîtraient orphelins : la suppression est
 * refusée si la base n'a aucun compte avec un avatar, sauf avec `--force`. Seuls les noms donnés par le téléversement sont
 * concernés, et jamais ceux de moins d'une heure. Une suppression est définitive : sauvegarder le dossier avant.
 *
 * Usage (depuis backend/, sur la machine qui porte le dossier public/avatars) :
 *   node scripts/cleanOrphanAvatars.js                              liste
 *   node scripts/cleanOrphanAvatars.js --apply --confirm=<base>     supprime
 * Variable : MONGO_URI (comme le serveur ; .env chargé automatiquement).
 */
import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';
import User from '../models/User.js';
import { AVATARS_DIRECTORY } from '../config/paths.js';
import { findOrphanAvatarFiles } from '../services/user/index.js';

const args = new Map(process.argv.slice(2).map((a) => {
    const [k, v] = a.replace(/^--/, '').split('=');
    return [k, v ?? true];
}));

const run = async () => {
    if (!process.env.MONGO_URI) throw new Error('MONGO_URI requis');
    await mongoose.connect(process.env.MONGO_URI);
    const database = mongoose.connection.name;

    const orphans = await findOrphanAvatarFiles();
    const accountsWithAvatar = await User.countDocuments({ avatar: { $nin: [null, ''] } });
    console.log(`Base : ${database} | dossier : ${AVATARS_DIRECTORY}`);
    console.log(`Comptes avec un avatar : ${accountsWithAvatar} | fichiers orphelins : ${orphans.length}`);
    orphans.forEach((name) => console.log(`  ${name}`));

    if (!args.has('apply')) {
        console.log('DRY-RUN : rien n\'a été supprimé.');
        return;
    }
    if (args.get('confirm') !== database) throw new Error(`--confirm=${database} requis`);
    if (!accountsWithAvatar && !args.has('force')) {
        throw new Error('Aucun compte de cette base n\'a d\'avatar : est-ce la bonne base ? (--force pour supprimer quand même)');
    }
    for (const name of orphans) {
        await fs.promises.rm(path.join(AVATARS_DIRECTORY, name), { force: true });
    }
    console.log(`${orphans.length} fichier(s) supprimé(s).`);
};

run()
    .catch((error) => {
        console.error(error.message);
        process.exitCode = 1;
    })
    .finally(() => mongoose.disconnect());
