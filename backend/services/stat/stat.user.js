/**
 * Les chiffres de l'utilisateur pour son profil : ce qu'il a repris, ce qu'il a demandé, et ses points. Mêmes règles que ceux du centre
 * (`stat.center.js`) : demandes dont le jour est passé, douze mois au plus, une permutation est une demande pourvue contre une vacation.
 */
import Demand from '../../models/Demand.js';
import PointTransfer from '../../models/PointTransfer.js';
import User from '../../models/User.js';
import { AppError } from '../../error/AppError.js';
import { activeAccount, personAccount } from '../../utils/accounts.js';
import { dayFilter, posterDayOf } from '../../utils/dates/dayAccess.js';
import { toPlainDate, todayIn } from '../../utils/dates/plainDate.js';
import { sameId } from '../../utils/ids.js';
import { findOrThrow } from '../../utils/mongo.js';
import { getCenterTimeZone } from '../center/center.timezone.js';
import { isPastDemand } from '../demand/demand.past.js';
import { CHART_MONTHS, FILLED, PERIOD_MONTHS, UNFILLED, increment, isSwap, mostRequestedShift } from './stat.center.js';

/**
 * @param {string} userId - l'appelant : ses propres chiffres, jamais ceux d'un autre
 * @returns {Promise<{ done: { replacements: number, swaps: number }, months: Array, asked: Object, weekdays: Array, topShift: ?Object,
 *   rank: { position: ?number, replacers: number }, points: { earned: number, spent: number, balance: number } }>}
 *   `done` : les demandes des autres qu'il a prises ; `asked` : les siennes, au format des totaux du centre
 */
export async function getMyStats(userId) {
    const user = await findOrThrow(User, userId, { message: 'Utilisateur non trouvé', select: 'centerId points' });
    if (!user.centerId) throw new AppError("Vous n'appartenez à aucun centre", 400);

    const today = todayIn(await getCenterTimeZone(user.centerId));
    const todayKey = today.toString();
    const from = today.subtract({ months: PERIOD_MONTHS }).toString();

    const [demands, members, transfers] = await Promise.all([
        Demand.find({
            centerId: user.centerId,
            status: { $in: [...FILLED, ...UNFILLED] },
            ...dayFilter('posterShift.day', 'posterShift.date', { gte: from }),
        })
            .select('status deleted posterId accepterId posterShift.day posterShift.date posterShift.shift accepterShift.shift')
            .lean(),
        // Le rang se mesure entre personnes : ni comptes de service, ni comptes désactivés
        User.find({ centerId: user.centerId, registrationStatus: 'verified', ...activeAccount(), ...personAccount() }).select('_id').lean(),
        PointTransfer.find({ status: 'completed', $or: [{ sender: userId }, { receiver: userId }] })
            .select('sender amount')
            .lean(),
    ]);

    const done = { replacements: 0, swaps: 0 };
    const asked = { replacements: 0, swaps: 0, unfilled: 0, upcomingOpen: 0, successRate: null };
    const months = new Map();
    for (let back = CHART_MONTHS - 1; back >= 0; back--) {
        const month = today.subtract({ months: back }).toString().slice(0, 7);
        months.set(month, { month, replacements: 0, swaps: 0 });
    }
    const weekdays = new Map();
    const shiftCounts = new Map();
    const replacementsBy = new Map();

    for (const demand of demands) {
        const day = posterDayOf(demand);
        const mine = sameId(demand.posterId, userId);
        if (!isPastDemand(demand, todayKey)) {
            if (mine && demand.status === 'open' && !demand.deleted) asked.upcomingOpen++;
            continue;
        }

        const filled = FILLED.includes(demand.status);
        const kind = isSwap(demand) ? 'swaps' : 'replacements';
        // `accepterId` est vide quand le compte de l'accepteur a été supprimé : la demande reste pourvue
        if (filled && demand.accepterId) {
            if (kind === 'replacements') increment(replacementsBy, String(demand.accepterId));
            if (sameId(demand.accepterId, userId)) {
                done[kind]++;
                const month = months.get(day.slice(0, 7));
                if (month) month[kind]++;
            }
        }

        if (!mine) continue;
        increment(weekdays, toPlainDate(day).dayOfWeek);
        if (demand.posterShift.shift) increment(shiftCounts, String(demand.posterShift.shift));
        if (filled) asked[kind]++;
        else asked.unfilled++;
    }

    const answered = asked.replacements + asked.swaps;
    if (answered + asked.unfilled > 0) asked.successRate = Math.round((answered / (answered + asked.unfilled)) * 100);

    const myCount = replacementsBy.get(String(userId)) ?? 0;
    const replacers = members.filter((member) => replacementsBy.get(String(member._id))).length;
    const position = myCount
        ? 1 + members.filter((member) => (replacementsBy.get(String(member._id)) ?? 0) > myCount).length
        : null;

    const points = { earned: 0, spent: 0, balance: user.points };
    for (const { sender, amount } of transfers) points[sameId(sender, userId) ? 'spent' : 'earned'] += amount;

    return {
        done,
        months: [...months.values()],
        asked,
        weekdays: [1, 2, 3, 4, 5, 6, 7].map((weekday) => ({ weekday, count: weekdays.get(weekday) ?? 0 })),
        topShift: await mostRequestedShift(shiftCounts),
        rank: { position, replacers },
        points,
    };
}
