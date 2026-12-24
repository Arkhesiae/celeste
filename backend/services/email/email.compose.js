/**
 * Ce que tous les mails ont en commun : expéditeurs, libellés, version texte, qui accepte de les recevoir et envoi.
 * Un service de mail s'en sert, il n'en écrit pas une copie.
 *
 * Noms des fonctions d'un service :
 *  - `build…Mail(s)` : fabrique le ou les mails à partir de données déjà lues (pure : ni base ni envoi), à attendre (`await`) ;
 *  - `send…Email` : fabrique et envoie, renvoie le résultat du transport (`sent` faux en cas d'échec). Il lève seulement quand
 *    l'appelant ne peut pas continuer sans le mail (code OTP, réinitialisation du mot de passe) ;
 *  - `notify…` : à appeler après l'écriture en base ; lit ses données, ne lève jamais, renvoie `{ sent }` (le nombre de mails
 *    réellement partis) et `error` en cas de panne.
 */
import * as emailService from './email.transport.js';
import { renderMail } from './email.renderer.js';

const sender = (address) => `Céleste <${address}@celeste-app.fr>`;

/** Expéditeurs. Une réponse à `ticket` rejoint le ticket (email.inbound.js) */
export const SENDERS = {
    notification: sender('notification'),
    otp: sender('otp'),
    reset: sender('reset'),
    ticket: sender('ticket'),
    /** Inscription approuvée ou rejetée : `EMAIL_FROM` s'il est défini (lu à chaque envoi) */
    account: () => process.env.EMAIL_FROM || sender('noreply'),
};

export const DEMAND_TYPE_TEXT = { switch: 'Permutation', hybrid: 'Hybride', substitution: 'Remplacement' };

export const demandTypeText = (type) => DEMAND_TYPE_TEXT[type] ?? type;

/**
 * Ce qu'est une demande pour un mail : le type publié tant que personne ne l'a prise, sinon ce qui a été accepté (une demande
 * hybride devient un remplacement ou une permutation). Une permutation est une demande dont l'accepteur a fourni sa vacation.
 * Après un désistement, la demande n'a plus d'accepteur : le type publié revient.
 */
export const effectiveDemandType = (demand) => {
    if (demand?.accepterShift?.shift) return 'switch';
    return demand?.accepterId ? 'substitution' : demand?.type;
};

const TICKET_TYPE_LABELS = { assistance: 'Assistance', review: 'Avis', other: 'Autre' };

export const ticketTypeLabel = (type) => TICKET_TYPE_LABELS[type] ?? type;

/**
 * Version texte d'un mail : salutation, paragraphes (les valeurs vides sont ignorées), signature.
 * @param {string|null} userName - prénom du destinataire ; sans lui, « Bonjour, »
 */
export function plainText (userName, ...paragraphs) {
    const hello = userName ? `Bonjour ${userName},` : 'Bonjour,';
    return [hello, ...paragraphs.filter(Boolean), "Cordialement,\nL'équipe Céleste"].join('\n\n');
}

/**
 * Un mail prêt à envoyer.
 * @param {{ to: string|string[], subject: string, template: string, data?: object, text: string, from?: string, headers?: object }} mail
 *   `template` : fichier de `templates/content` ; `to` peut être absent pour un envoi groupé (`sendBulkEmail`)
 */
export async function buildMail ({ to, subject, template, data = {}, text, from = SENDERS.notification, headers }) {
    return {
        from,
        ...(to && { to }),
        subject,
        html: await renderMail(template, data),
        text,
        ...(headers && { headers }),
    };
}

/**
 * L'utilisateur a une adresse et n'a coupé ni tous les mails ni cette catégorie (une catégorie non définie est acceptée).
 * L'état du compte se contrôle à part (`isActiveAccount`) : le mail « compte désactivé » part vers un compte inactif.
 * @param {object} user - avec `email` et `preferences`
 * @param {'replacement'|'switch'|'announcements'|'points'} [category]
 */
export function wantsMail (user, category) {
    const preferences = user?.preferences?.emails;
    return Boolean(user?.email?.trim())
        && preferences?.all !== false
        && (!category || preferences?.categories?.[category] !== false);
}

/** Envoie un mail pour un `notify…` : `{ sent: 0 | 1 }`, avec `error` quand le transport a échoué */
export async function deliver (mail) {
    const result = await emailService.sendEmail(mail);
    return result.sent ? { sent: 1 } : { sent: 0, error: result.error };
}

/** Le corps d'un `notify…` : ne lève jamais, une panne de mail ne doit pas faire échouer l'opération déjà enregistrée */
export async function neverThrow (label, notify) {
    try {
        return await notify();
    } catch (error) {
        console.error(`❌ Erreur envoi email (${label}) :`, error);
        return { sent: 0, error: error.message };
    }
}
