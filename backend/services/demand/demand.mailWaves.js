import Demand from '../../models/Demand.js';
import DemandMail from '../../models/DemandMail.js';
import Rule from '../../models/Rule.js';
import { MIN_POINTS_BALANCE } from '../../config/points.js';
import { sendAvailableDemandEmail } from '../email/demand/demand.emails.js';
import { computeUserPool } from './demand.userPool.js';

/**
 * Mail « nouvelle demande » par vagues selon le solde (règle « Envoi différé des demandes » `{ enabled, bandSize, delayMinutes }`,
 * par centre). Désactivée (par défaut) : tout le pool est prévenu à la publication. Activée : les soldes sont découpés en tranches de
 * `bandSize` points à partir de `MIN_POINTS_BALANCE` ; la plus basse (-40…-31 et en dessous avec 10 points) est prévenue tout de
 * suite, chaque suivante `delayMinutes` après la précédente, les soldes de 0 et plus en dernier. Une tranche vide ne fait pas attendre.
 * Les envois différés sont des `DemandMail`, envoyés par `jobs/demandMailJob.js` si la demande est encore ouverte et la personne
 * encore compatible (pool recalculé pour elle).
 */

/** Tranche d'un solde : 0 = la plus basse, la dernière = 0 point et plus */
export const bandOf = (points, bandSize) => {
    const negative = Math.ceil(-MIN_POINTS_BALANCE / bandSize);
    return points < 0 ? Math.min(negative - 1, Math.max(0, Math.floor((points - MIN_POINTS_BALANCE) / bandSize))) : negative;
};

/** Délai (en vagues) de chaque personne : le rang de sa tranche parmi celles du pool (fonction pure) */
export const waveRanks = (pool, bandSize) => {
    const bands = [...new Set(pool.map((user) => bandOf(user.points, bandSize)))].sort((a, b) => a - b);
    return pool.map((user) => bands.indexOf(bandOf(user.points, bandSize)));
};

const positive = (value, fallback) => (Number.isInteger(value) && value > 0 ? value : fallback);

/** Prévient le pool d'une demande publiée, tout de suite ou par vagues */
export async function dispatchAvailableDemandMails (demand, pool, { now = new Date() } = {}) {
    const rule = await Rule.findOne({ name: 'Envoi différé des demandes' });
    const config = rule?.getValueForCenter(demand.centerId);
    if (!config?.enabled) return sendAvailableDemandEmail(pool, demand);

    const bandSize = Math.min(positive(config.bandSize, 10), -MIN_POINTS_BALANCE);
    const delay = positive(config.delayMinutes, 30) * 60_000;
    const ranks = waveRanks(pool, bandSize);
    const later = pool.flatMap((user, i) => (ranks[i] ? [{ demandId: demand._id, userId: user.userId, notifyAt: new Date(now.getTime() + ranks[i] * delay) }] : []));

    await DemandMail.insertMany(later); // avant le premier envoi : un échec de celui-ci ne perd pas les suivants
    return sendAvailableDemandEmail(pool.filter((_, i) => !ranks[i]), demand);
}

/** Envoie les mails différés arrivés à échéance (toutes les 5 minutes) ; une ligne en échec est relâchée pour le passage suivant */
export async function sendDueDemandMails ({ now = new Date() } = {}) {
    const rows = [];
    for (const row of await DemandMail.find({ sentAt: null, notifyAt: { $lte: now } })) {
        if (await DemandMail.findOneAndUpdate({ _id: row._id, sentAt: null }, { sentAt: now })) rows.push(row);
    }

    let sent = 0;
    for (const demandId of new Set(rows.map((row) => String(row.demandId)))) {
        const mine = rows.filter((row) => String(row.demandId) === demandId);
        let failed = mine.map((row) => row.userId);
        try {
            const demand = await Demand.findOne({ _id: demandId, status: 'open', deleted: { $ne: true } }).populate([
                { path: 'posterId', select: 'name lastName email personalData.phoneNumber' },
                { path: 'posterShift.shift', populate: { path: 'variations' } },
                { path: 'posterShift.selectedVariation' },
                { path: 'posterShift.teamId', select: 'name' },
                { path: 'acceptedSwitches.shift', select: 'name default' },
            ]);
            failed = [];
            if (!demand) continue;
            const pool = await computeUserPool(demand, { userIds: mine.map((row) => row.userId) });
            const result = pool.length ? await sendAvailableDemandEmail(pool, demand) : { sent: 0, errors: [] };
            sent += result.sent;
            const emails = new Set(result.errors.map((item) => item.email));
            failed = pool.filter((user) => emails.has(user.email)).map((user) => user.userId); // `sendMassEmail` ne lève pas
        } catch (error) {
            console.error(`❌ Mails différés non envoyés pour la demande ${demandId}:`, error.message);
        }
        if (failed.length) await DemandMail.updateMany({ demandId, userId: { $in: failed } }, { sentAt: null });
    }
    return sent;
}
