/**
 * Chiffres d'un centre pour le tableau de bord : activité des demandes sur les douze derniers mois et soldes de points.
 */
import Demand from '../../models/Demand.js';
import Shift from '../../models/Shift.js';
import Team from '../../models/Team.js';
import User from '../../models/User.js';
import { activeAccount, personAccount } from '../../utils/accounts.js';
import { dayFilter, posterDayOf } from '../../utils/dates/dayAccess.js';
import { toPlainDate, todayIn } from '../../utils/dates/plainDate.js';
import { avatarFrameOf } from '../../utils/onboardingXp.js';
import { findLiveCenter } from '../center/center.find.js';
import { isPastDemand } from '../demand/demand.past.js';
import { getCenterTimeZone } from '../center/center.timezone.js';

export const PERIOD_MONTHS = 12;
export const CHART_MONTHS = 6;
const PODIUM_SIZE = 3;

// Une demande dont le jour est passé : pourvue (reprise), ou restée sans repreneur. Le statut `open` compte avec `expired` : la tâche qui
// expire les demandes ne passe que toutes les 30 minutes. Les demandes annulées ne comptent ni d'un côté ni de l'autre.
export const FILLED = ['accepted', 'completed'];
export const UNFILLED = ['open', 'expired'];

/** Une demande prise en échange d'une vacation est une permutation ; sinon c'est un remplacement (quel que soit son type de départ) */
export const isSwap = (demand) => Boolean(demand.accepterShift?.shift);

/** Rang « à égalité » : 1, 1, 3. `entries` est déjà trié du plus grand au plus petit */
export const withRanks = (entries) =>
    entries.map((entry) => ({ ...entry, rank: 1 + entries.filter((other) => other.count > entry.count).length }));

export const increment = (map, key) => map.set(key, (map.get(key) ?? 0) + 1);

/**
 * Sauf `upcomingOpen`, les comptes de demandes portent sur celles dont le jour (de la vacation d'origine) est passé, dans le fuseau du
 * centre, depuis douze mois au plus : « réalisé », jamais « prévu ». Le champ `deleted` n'est pas filtré : la tâche d'expiration le pose
 * sur toutes les demandes terminées ou expirées.
 *
 * Le podium ne nomme que des membres actifs et vérifiés du centre ; le nombre de membres et la moyenne des points portent sur eux. Les
 * comptes de service (solde illimité) n'en font pas partie.
 *
 * @param {string} centerId
 * @param {string} viewerId - l'appelant, pour ses propres chiffres (`mine.points` est null s'il n'est pas membre du centre)
 */
export async function getCenterStats (centerId, viewerId) {
    await findLiveCenter(centerId);
    const today = todayIn(await getCenterTimeZone(centerId));
    const todayKey = today.toString();
    const from = today.subtract({ months: PERIOD_MONTHS }).toString();

    const [demands, members, teams] = await Promise.all([
        Demand.find({
            centerId,
            status: { $in: [...FILLED, ...UNFILLED] },
            ...dayFilter('posterShift.day', 'posterShift.date', { gte: from }),
        }).select('status deleted accepterId posterShift.day posterShift.date posterShift.shift accepterShift.shift').lean(),
        User.find({ centerId, registrationStatus: 'verified', ...activeAccount(), ...personAccount() }).select('name lastName avatar points preferences.avatarFrame onboarding').lean(),
        Team.countDocuments({ center: centerId, deleted: { $ne: true } }),
    ]);

    const totals = { replacements: 0, swaps: 0, unfilled: 0, upcomingOpen: 0, successRate: null };
    const mine = { replacements: 0, swaps: 0, points: null };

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
        if (!isPastDemand(demand, todayKey)) {
            if (demand.status === 'open' && !demand.deleted) totals.upcomingOpen++;
            continue;
        }

        increment(weekdays, toPlainDate(day).dayOfWeek);
        if (demand.posterShift.shift) increment(shiftCounts, String(demand.posterShift.shift));

        if (UNFILLED.includes(demand.status)) {
            totals.unfilled++;
            continue;
        }

        const kind = isSwap(demand) ? 'swaps' : 'replacements';
        totals[kind]++;
        const month = months.get(day.slice(0, 7));
        if (month) month[kind]++;

        // `accepterId` est vide quand le compte de l'accepteur a été supprimé : la demande reste pourvue
        if (!demand.accepterId) continue;
        if (String(demand.accepterId) === String(viewerId)) mine[kind]++;
        if (kind === 'replacements') increment(replacementsBy, String(demand.accepterId));
    }

    const filled = totals.replacements + totals.swaps;
    if (filled + totals.unfilled > 0) totals.successRate = Math.round((filled / (filled + totals.unfilled)) * 100);

    const ranked = members
        .map((member) => ({
            _id: member._id,
            name: member.name,
            lastName: member.lastName,
            avatar: member.avatar || '',
            ...avatarFrameOf(member),
            count: replacementsBy.get(String(member._id)) ?? 0,
        }))
        .filter((member) => member.count > 0)
        .sort((a, b) => b.count - a.count || a.lastName.localeCompare(b.lastName, 'fr'));

    const balances = members.map((member) => member.points ?? 0);
    mine.points = members.find((member) => String(member._id) === String(viewerId))?.points ?? null;

    return {
        center: { members: members.length, teams },
        totals,
        months: [...months.values()],
        weekdays: [1, 2, 3, 4, 5, 6, 7].map((weekday) => ({ weekday, count: weekdays.get(weekday) ?? 0 })),
        topShift: await mostRequestedShift(shiftCounts),
        topReplacers: withRanks(ranked).slice(0, PODIUM_SIZE),
        points: balances.length
            ? {
                average: Math.round((balances.reduce((sum, value) => sum + value, 0) / balances.length) * 10) / 10,
                min: Math.min(...balances),
                max: Math.max(...balances),
                distribution: balanceDistribution(balances),
            }
            : null,
        mine,
    };
}

/** Combien de membres ont chaque solde, du plus bas au plus haut : des nombres seuls, aucun nom */
function balanceDistribution (balances) {
    const counts = new Map();
    for (const value of balances) counts.set(value, (counts.get(value) ?? 0) + 1);
    return [...counts].sort(([a], [b]) => a - b).map(([value, count]) => ({ value, count }));
}

/** La vacation la plus demandée, par nom : chaque rotation a ses propres documents `Shift`, un même « J » en a donc plusieurs */
export async function mostRequestedShift (countsById) {
    if (!countsById.size) return null;
    const shifts = await Shift.find({ _id: { $in: [...countsById.keys()] } }).select('name').lean();

    const byName = new Map();
    for (const shift of shifts) byName.set(shift.name, (byName.get(shift.name) ?? 0) + countsById.get(String(shift._id)));

    const [best] = [...byName].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'fr'));
    return best ? { name: best[0], count: best[1] } : null;
}
