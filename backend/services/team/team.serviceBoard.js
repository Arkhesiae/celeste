import Team from '../../models/Team.js';
import { computeUserShifts } from '../planning/planning.userShifts.js';
import { avatarFrameOf } from '../../utils/onboardingXp.js';
import { findLiveCenter } from '../center/center.find.js';
import { findGridMembers, readCounterparts, readTeamShifts } from './team.grid.js';

/**
 * Tableau de service d'un jour : qui travaille, par équipe puis par vacation. L'équipe est le premier regroupement ; l'en-tête de
 * chaque équipe porte sa vacation du jour (celle du tour de service), et chaque agent la sienne, qui peut différer (remplacement,
 * permutation, variation).
 */

/** Le nom de la variation choisie : une variation du tour (objet), ou `vic` / `disp` / `pres` (texte) */
const variationOf = (selected) => (typeof selected === 'object' ? (selected?.name ?? null) : (selected ?? null));

/**
 * La ligne d'un agent, ou `null` s'il ne travaille pas ce jour-là. Un agent remplacé reste listé (il ne tient plus rien, mais la
 * vacation cédée et son remplaçant sont utiles à lire).
 * @param {Object} result - le jour de computeUserShifts
 */
const toBoardRow = (result, { user, isRenfort, counterpart }) => {
    const replaced = result.presence === 'replaced';
    if (!result.isWorked && !replaced) return null;

    const shift = result.shiftData?.shift ?? (replaced ? result.substitution?.gave?.shift : null) ?? null;
    const selected = result.shiftData?.selectedVariation;
    return {
        userId: user._id,
        name: user.name,
        lastName: user.lastName,
        avatar: user.avatar ?? null,
        ...avatarFrameOf(user),   // le cadre de niveau, pour qui l'a choisi
        isRenfort,
        shiftName: shift?.name ?? null,
        variation: variationOf(selected),
        isVic: selected === 'vic',
        presence: result.presence,
        isReplaced: replaced,
        counterpart,
        // Une entrée de calendrier travaillée (formation, bureau...) : son type, pour l'afficher à la place d'une vacation
        entryType: ['shift', 'empty'].includes(result.type) ? null : result.type,
        startTime: result.startTime ?? shift?.default?.startTime ?? null,
        endTime: result.endTime ?? shift?.default?.endTime ?? null,
        comment: result.comment || '',
        hasConcurrentShifts: Boolean(result.concurrentShifts?.length),
    };
};

const byRoleThenName = (a, b) => Number(a.isRenfort) - Number(b.isRenfort)
    || `${a.lastName}${a.name}`.localeCompare(`${b.lastName}${b.name}`);

/**
 * @param {string} centerId
 * @param {string} date - YYYY-MM-DD (le jour du centre ; une vacation de nuit appartient au jour où elle commence)
 * @returns {Promise<{ date: string, teams: Array<{ team: Object, shift: Object|null, members: Array }> }>}
 */
export async function getServiceBoard (centerId, date) {
    await findLiveCenter(centerId);
    const teams = await Team.find({ center: centerId, deleted: { $ne: true } }).sort({ order: 1, name: 1 }).lean();

    const blocks = await Promise.all(teams.map(async (team) => {
        const members = await findGridMembers(team, [date]);
        const { teamShifts } = await readTeamShifts(team, [date]);
        const counterpartOf = await readCounterparts(members.map((member) => member.user._id), [date]);

        const rows = (await Promise.all(members.map(async ({ user, isRenfort }) => {
            const [result] = await computeUserShifts([date], user._id);
            return toBoardRow(result, { user, isRenfort, counterpart: counterpartOf(user._id, date) });
        }))).filter(Boolean).sort(byRoleThenName);

        return { team: { _id: team._id, name: team.name }, shift: teamShifts[date] ?? null, members: rows };
    }));

    // Une équipe dont personne ne travaille ce jour-là n'a rien à montrer
    return { date, teams: blocks.filter((block) => block.members.length) };
}
