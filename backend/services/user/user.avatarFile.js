import fs from 'fs';
import path from 'path';
import User from '../../models/User.js';
import { AVATARS_DIRECTORY } from '../../config/paths.js';

/**
 * Les fichiers des avatars (un fichier par téléversement, servis à qui connaît leur adresse) : ils ne doivent pas survivre à
 * leur usage. Seul endroit qui en supprime ; un fichier n'est retiré que si plus aucun compte ne le désigne.
 */

const ADDRESS_PREFIX = '/avatars/';
/** Les noms que donne multer (user.routes.js) : le nettoyage ne touche à rien d'autre dans le dossier */
const UPLOADED_NAME = /^avatar-\d+-\d+\.png$/;

const removeFile = async (file) => {
    try {
        await fs.promises.rm(file, { force: true });
    } catch (error) {
        console.error(`Avatar non supprimé (${file}) :`, error.message);
    }
};

/**
 * Supprime le fichier d'une adresse d'avatar (`/avatars/<fichier>`) s'il n'est plus désigné par aucun compte. À appeler après
 * l'écriture qui l'abandonne. Ne lève jamais : un fichier resté là ne doit pas faire échouer l'opération.
 */
export async function removeAvatarFile (avatar) {
    if (!avatar?.startsWith(ADDRESS_PREFIX)) return;
    try {
        if (await User.exists({ avatar })) return;
    } catch (error) {
        console.error(`Avatar conservé, usage non vérifié (${avatar}) :`, error.message);
        return;
    }
    await removeFile(path.join(AVATARS_DIRECTORY, path.basename(avatar)));
}

/** Supprime un fichier téléversé que rien n'a encore désigné (envoi refusé) */
export const discardUpload = (upload) => (upload?.path ? removeFile(upload.path) : Promise.resolve());

/**
 * Les fichiers téléversés qu'aucun compte ne désigne (lecture seule). Les plus récents sont laissés : leur compte est peut-être
 * en train d'être mis à jour.
 * @param {{ minimumAgeMs?: number }} [opts]
 * @returns {Promise<string[]>} noms de fichiers
 */
export async function findOrphanAvatarFiles ({ minimumAgeMs = 60 * 60 * 1000 } = {}) {
    const names = await fs.promises.readdir(AVATARS_DIRECTORY).catch((error) => {
        if (error.code === 'ENOENT') return [];
        throw error;
    });
    const used = new Set((await User.distinct('avatar')).filter(Boolean).map((avatar) => path.basename(avatar)));

    const orphans = [];
    for (const name of names.filter((file) => UPLOADED_NAME.test(file) && !used.has(file))) {
        const { mtimeMs } = await fs.promises.stat(path.join(AVATARS_DIRECTORY, name));
        if (Date.now() - mtimeMs >= minimumAgeMs) orphans.push(name);
    }
    return orphans;
}
