import Demand from '../../../models/Demand.js';
import { idOf } from '../../../utils/ids.js';
import User from '../../../models/User.js';
import * as emailService from '../email.transport.js';
import { deliver, neverThrow } from '../email.compose.js';
import { buildCancelledDemandMail, buildSystemCancelMail, buildWithdrawalMail } from './demand.emails.js';

/**
 * Notifications envoyées aux tiers touchés quand une demande est annulée ou qu'un accepteur
 * en est retiré en dehors d'une action directe de leur part (changement d'équipe, changement de tour de service).
 * Les emails sont volontairement génériques : ils ne précisent ni la cause ni que l'opération est automatique.
 *  - retrait d'un accepteur → l'auteur reçoit l'email « désistement » (withdrawal), le même que
 *    lorsque l'accepteur se désiste lui-même
 *  - annulation → l'auteur et/ou l'accepteur reçoivent l'email « demande annulée » (systemCancel), cascade comprise
 *
 * À appeler APRÈS le commit de la transaction : un rollback n'envoie donc aucun email. Ne lève jamais :
 * une panne d'envoi ne doit pas faire échouer l'opération métier.
 */

/**
 * @param {Object} params
 * @param {Array<string|ObjectId>} [params.cancelledIds] - demandes annulées (cascade comprise)
 * @param {Array<{ demandId, accepterId }>} [params.withdrawn] - demandes rouvertes après retrait d'un accepteur
 * @param {string|ObjectId} [params.actorId] - utilisateur à l'origine du changement : jamais notifié
 * @param {{ demands: Array, accepters: Array, excludedUserIds?: string[] }} [params.loaded] - documents lus avant le commit, quand
 *   ils n'existent plus après (compte supprimé) : `demands` avec `posterId` / `accepterId` peuplés ; `excludedUserIds` : jamais notifiés
 * @param {Array<string>} [params.excludedUserIds] - autres utilisateurs à ne pas notifier (compte désactivé)
 * @returns {Promise<{ sent: number }>}
 */
export const notifyDemandChanges = ({ cancelledIds = [], withdrawn = [], actorId, loaded, excludedUserIds = [] } = {}) =>
    neverThrow('changement de demandes', async () => {
        const ids = [...new Set([...cancelledIds, ...withdrawn.map((w) => w.demandId)].map(String))];
        if (!ids.length) return { sent: 0 };

        const [demands, accepters] = loaded ? [loaded.demands, loaded.accepters.filter(Boolean)] : await Promise.all([
            Demand.find({ _id: { $in: ids } }).populate([
                { path: 'posterId', select: 'name lastName email personalData.phoneNumber' },
                { path: 'accepterId', select: 'name lastName email personalData.phoneNumber' },
            ]),
            User.find({ _id: { $in: [...new Set(withdrawn.map((w) => String(w.accepterId)))] } }).select('name lastName email personalData.phoneNumber'),
        ]);

        const demandById = new Map(demands.map((d) => [idOf(d), d]));
        const accepterById = new Map(accepters.map((u) => [idOf(u), u]));
        const skip = actorId ? idOf(actorId) : null;
        const excluded = new Set([...(skip ? [skip] : []), ...(loaded?.excludedUserIds ?? []), ...excludedUserIds]);
        const isRecipient = (user) => user?.email?.trim() && !excluded.has(idOf(user));

        const mails = [];

        // Accepteur retiré → l'auteur est prévenu que sa demande est de nouveau ouverte
        for (const { demandId, accepterId } of withdrawn) {
            const demand = demandById.get(String(demandId));
            const accepter = accepterById.get(String(accepterId));
            if (demand && accepter && isRecipient(demand.posterId)) mails.push(await buildWithdrawalMail(demand, accepter));
        }

        // Demande annulée → l'auteur et l'accepteur (s'il y en avait un)
        for (const id of new Set(cancelledIds.map(String))) {
            const demand = demandById.get(id);
            if (!demand) continue;
            if (isRecipient(demand.posterId)) mails.push(await buildSystemCancelMail(demand, 'poster'));
            if (isRecipient(demand.accepterId)) mails.push(await buildSystemCancelMail(demand, 'accepter'));
        }

        const sent = mails.length ? (await emailService.sendMassEmail(mails)).sent : 0;

        console.log(`📧 Notifications de changement de demandes : ${sent} email(s)`);
        return { sent };
    });

/**
 * Prévient les personnes touchées quand une demande est annulée par une action directe d'un utilisateur (`demand.cancel.js`).
 *  - l'auteur annule sa propre demande acceptée : l'accepteur reçoit l'email « demande annulée » (cancelledDemand) ; l'auteur
 *    n'est pas prévenu, c'est lui qui agit ;
 *  - quelqu'un d'autre l'annule (un administrateur par exemple) : l'auteur et l'accepteur reçoivent l'email générique
 *    d'annulation, comme pour un changement de planning ;
 *  - les demandes annulées en cascade (celles qui en dépendaient) sont traitées comme les annulations d'un changement de
 *    planning (`notifyDemandChanges`) : leurs auteurs et accepteurs sont prévenus, sauf `actorId`.
 *
 * À appeler APRÈS le commit de la transaction. Ne lève jamais.
 *
 * @param {Object} params
 * @param {string|ObjectId} params.demandId - la demande annulée à la demande de l'utilisateur
 * @param {Array<string|ObjectId>} [params.cascadedIds] - demandes annulées avec elle
 * @param {string|ObjectId} [params.actorId] - utilisateur qui annule : jamais notifié
 * @returns {Promise<{ sent: number }>}
 */
export const notifyDemandCancelledByUser = ({ demandId, cascadedIds = [], actorId } = {}) =>
    neverThrow('annulation de demande', async () => {
        const demand = await Demand.findById(demandId).populate([
            { path: 'posterId', select: 'name lastName email personalData.phoneNumber' },
            { path: 'accepterId', select: 'name lastName email personalData.phoneNumber' },
        ]);
        if (!demand) return { sent: 0 };

        const posterIsActor = actorId && idOf(demand.posterId) === idOf(actorId);
        if (!posterIsActor) return notifyDemandChanges({ cancelledIds: [demandId, ...cascadedIds], actorId });

        // Seule une demande acceptée a un accepteur (le retrait ou l'annulation de l'acceptation le remet à zéro)
        const own = demand.accepterId?.email?.trim() ? await deliver(await buildCancelledDemandMail(demand)) : { sent: 0 };
        const cascade = await notifyDemandChanges({ cancelledIds: cascadedIds, actorId });
        return { sent: own.sent + cascade.sent };
    });
