/**
 * Progression du parcours de découverte (« XP », expérimental) d'un utilisateur.
 *
 * Rien n'est branché sur les actions de l'application : la progression se lit dans ce qui existe déjà (profil, équipes, notes,
 * calendrier, demandes, transferts, tickets). Une quête constatée est notée sur le compte (`User.onboarding.quests`) et n'est plus
 * jamais reprise : se désister, effacer son numéro ou voir son solde repartir ensuite ne retire pas d'XP. Quand toutes le sont,
 * `onboarding.completedAt` date le badge. La lecture écrit donc ces deux champs (et eux seuls) ; la relire est sans effet.
 * Les quêtes hors prise en main (`starter`) ne sont vérifiées qu'une fois celle-ci terminée. Les quêtes de saison (`special`) ne
 * comptent pas pour le badge et restent vérifiées après lui.
 */
import { Temporal } from '@js-temporal/polyfill';
import User from '../../models/User.js';
import Demand from '../../models/Demand.js';
import DayComment from '../../models/DayComment.js';
import PointTransfer from '../../models/PointTransfer.js';
import Ticket from '../../models/Ticket.js';
import { Assignment, Modification } from '../../models/CalendarEntry.js';
import { ONBOARDING_QUESTS, SEASON_NIGHT } from '../../config/onboarding.js';
import { UNLIMITED_POINTS_THRESHOLD } from '../../config/points.js';
import Shift from '../../models/Shift.js';
import { findOrThrow } from '../../utils/mongo.js';
import { todayIn } from '../../utils/dates/plainDate.js';
import { posterDayOf } from '../../utils/dates/dayAccess.js';
import { getEffectiveShiftTimes } from '../../utils/shifts/getEffectiveShiftTimes.js';
import { getCenterTimeZone } from '../center/center.timezone.js';
import { findLatestRotation } from '../rotation/rotation.timeline.js';

/**
 * Le tour de service en vigueur aujourd'hui n'offre aucune variante : il n'y a rien à choisir, et la prise en main ne doit pas
 * rester bloquée là. Sans centre ou sans tour en vigueur, on ne sait pas encore : faux.
 */
const hasNothingToVary = async ({ centerId }) => {
    if (!centerId) return false;
    const rotation = await findLatestRotation(centerId, todayIn(await getCenterTimeZone(centerId)));
    if (!rotation) return false;
    return !await Shift.exists({ _id: { $in: rotation.days }, type: 'work', 'variations.0': { $exists: true } });
};

/**
 * La vacation (jour de départ, heures locales du centre) empiète-t-elle, même en partie, sur la nuit qui commence le soir du
 * `month`-`dayOfMonth` de l'année `year` ?
 */
const overlapsNight = ({ day, startTime, endTime, endsNextDay }, year, month, dayOfMonth) => {
    const night = Temporal.PlainDate.from({ year, month, day: dayOfMonth });
    const nightStart = night.toPlainDateTime(SEASON_NIGHT.from);
    const nightEnd = night.add({ days: 1 }).toPlainDateTime(SEASON_NIGHT.to);
    const first = Temporal.PlainDate.from(day);
    const start = first.toPlainDateTime(startTime);
    const end = first.add({ days: endsNextDay ? 1 : 0 }).toPlainDateTime(endTime);
    return Temporal.PlainDateTime.compare(start, nightEnd) < 0 && Temporal.PlainDateTime.compare(end, nightStart) > 0;
};

/**
 * Un remplacement accepté (en cours ou assuré, d'une année quelconque) dont la vacation empiète sur la nuit du `month`-`dayOfMonth`.
 * Une permutation n'en est pas un : l'accepteur y donne une vacation à lui (`accepterShift.shift`).
 */
const replacedDuringNight = (month, dayOfMonth) => async (user) => {
    const demands = await Demand.find({ accepterId: user._id, status: { $in: ['accepted', 'completed'] } })
        .select('posterShift accepterShift')
        .populate({ path: 'posterShift.shift', select: 'default variations', populate: { path: 'variations' } });
    return demands.some((demand) => {
        const times = !demand.accepterShift?.shift && getEffectiveShiftTimes(demand.posterShift.shift, demand.posterShift.selectedVariation);
        const day = posterDayOf(demand);
        if (!times || !day) return false;
        // Un jour de l'année suivante peut être la fin de la nuit du 31 décembre précédent
        const year = Temporal.PlainDate.from(day).year;
        return [year - 1, year].some((y) => overlapsNight({ day, ...times }, y, month, dayOfMonth));
    });
};

/** Pour chaque quête sans palier : ce compte la remplit-il ? */
const CHECKS = {
    avatar: (user) => Boolean(user.avatar),
    phone: (user) => Boolean(user.personalData?.phoneNumber),
    team: (user) => user.teams.some((occurrence) => occurrence.teamId),
    note: (user) => DayComment.exists({ userId: user._id }),
    // Une entrée saisie à la main, même annulée ensuite ; celles d'une demande (`substitution`) ne le sont pas
    entry: (user) => Assignment.exists({ userId: user._id, subType: { $ne: 'substitution' } }),
    variation: async (user) =>
        Boolean(await Modification.exists({ userId: user._id, subType: 'variation' })) || hasNothingToVary(user),
    // L'expéditeur d'un ticket est reconnu à l'adresse saisie : il faut celle du compte
    assistance: (user) => Ticket.exists({ senderId: user._id }),
    demand: (user) => Demand.exists({ posterId: user._id }),
    transfer: (user) => PointTransfer.exists({ sender: user._id, type: 'transfer', status: 'completed' }),
    // Une des siennes qu'un collègue a assurée, ou une qu'il a assurée : `completed` est posé une fois le jour passé
    complete: (user) => Demand.exists({
        status: 'completed',
        $or: [{ posterId: user._id, accepterId: { $ne: null } }, { accepterId: user._id }],
    }),
    christmas: replacedDuringNight(12, 24),
    newYearsEve: replacedDuringNight(12, 31),
};

/** Les valeurs que les quêtes à palier comparent à leur `target` ; `null` : ne compte pas pour ce compte */
const MEASURES = {
    accepted: (user) => Demand.countDocuments({ accepterId: user._id, status: { $in: ['accepted', 'completed'] } }),
    // Le solde illimité d'un compte de service n'atteint aucun palier
    balance: (user) => (user.points >= UNLIMITED_POINTS_THRESHOLD ? null : user.points),
};

const reaches = (value, target) => value !== null && (target < 0 ? value <= target : value >= target);

/** Les mesures de ces quêtes à palier, chacune lue une seule fois */
const readMeasures = async (quests, user) => {
    const names = [...new Set(quests.map((quest) => quest.measure).filter(Boolean))];
    return Object.fromEntries(await Promise.all(names.map(async (name) => [name, await MEASURES[name](user)])));
};

const STARTERS = ONBOARDING_QUESTS.filter((quest) => quest.starter);
const OTHERS = ONBOARDING_QUESTS.filter((quest) => !quest.starter);
const SPECIALS = ONBOARDING_QUESTS.filter((quest) => quest.special);
// Le badge s'obtient sans les quêtes de saison
const REQUIRED = ONBOARDING_QUESTS.filter((quest) => !quest.special);

/** La prise en main est-elle terminée ? Les autres quêtes sont alors déverrouillées */
const hasFinishedStarters = (earned) => STARTERS.every(({ id }) => earned.has(id));

/** Parmi ces quêtes, celles que le compte n'avait pas et remplit : elles rejoignent `earned` */
const findMet = async (user, quests, earned) => {
    const pending = quests.filter(({ id }) => !earned.has(id));
    const measures = await readMeasures(pending, user);
    const results = await Promise.all(pending.map((quest) =>
        quest.measure ? reaches(measures[quest.measure], quest.target) : CHECKS[quest.id](user)));
    const met = pending.filter((_, index) => results[index]).map(({ id }) => id);

    met.forEach((id) => earned.add(id));
    return { met, measures };
};

/**
 * Note les quêtes nouvellement remplies ; renvoie leurs identifiants et les mesures lues. Badge acquis : seules les quêtes de saison
 * restent à vérifier.
 */
const unlockQuests = async (user, earned, badged) => {
    const starters = badged ? { met: [] } : await findMet(user, STARTERS, earned);
    // Les autres ensuite, dès la même lecture si la prise en main vient de se terminer
    const others = hasFinishedStarters(earned) ? await findMet(user, badged ? SPECIALS : OTHERS, earned) : { met: [], measures: {} };
    const unlocked = [...starters.met, ...others.met];

    if (unlocked.length) {
        await User.updateOne({ _id: user._id }, { $addToSet: { 'onboarding.quests': { $each: unlocked } } }, { timestamps: false });
    }
    return { unlocked, measures: others.measures };
};

/** Date le badge, une seule fois */
const awardBadge = async (userId) => {
    const completedAt = new Date();
    await User.updateOne({ _id: userId, 'onboarding.completedAt': null }, { 'onboarding.completedAt': completedAt }, { timestamps: false });
    return completedAt;
};

/**
 * Une quête telle que l'appelant la reçoit. Verrouillée : ni acquise ni mesurée. À palier et pas encore acquise : avec sa mesure
 * actuelle (`current`).
 */
const describeQuest = ({ id, xp, measure, target }, { done, locked, measures }) => ({
    id,
    xp,
    done,
    locked,
    ...(measure && { target, ...(!done && !locked && measures[measure] !== null && { current: measures[measure] }) }),
});

/**
 * @param {string} userId
 * @returns {Promise<{ xp: number, maxXp: number, completedAt: Date|null, unlocked: string[],
 *   quests: Array<{ id: string, xp: number, done: boolean, locked: boolean, target?: number, current?: number }> }>}
 *   `unlocked` : les quêtes constatées par cette lecture ; `locked` : en attente de la fin de la prise en main
 */
export async function getOnboardingProgress (userId) {
    const user = await findOrThrow(User, userId, {
        message: 'Utilisateur non trouvé',
        select: 'avatar personalData.phoneNumber teams points centerId onboarding',
    });
    let completedAt = user.onboarding?.completedAt ?? null;
    const earned = new Set(user.onboarding?.quests ?? []);

    const { unlocked, measures } = await unlockQuests(user, earned, Boolean(completedAt));

    if (!completedAt && REQUIRED.every(({ id }) => earned.has(id))) {
        completedAt = await awardBadge(user._id);
    }

    const startersDone = hasFinishedStarters(earned);
    const quests = ONBOARDING_QUESTS.map((quest) => {
        const locked = !completedAt && !quest.starter && !startersDone;
        // Le badge vaut pour toutes les quêtes, sauf celles de saison : elles ne sont acquises que si on les a faites
        const done = (Boolean(completedAt) && !quest.special) || (!locked && earned.has(quest.id));
        return describeQuest(quest, { done, locked, measures });
    });
    const sum = (list) => list.reduce((total, quest) => total + quest.xp, 0);
    return { xp: sum(quests.filter((quest) => quest.done)), maxXp: sum(quests), completedAt, unlocked, quests };
}
