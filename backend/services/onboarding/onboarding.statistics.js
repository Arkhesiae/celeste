/**
 * Statistiques du parcours de découverte pour l'administration : combien de personnes ont acquis chaque quête, et combien ont chaque
 * total d'XP (le front en déduit les niveaux, dont il détient les seuils). Lecture seule : elle compte ce qui est noté sur les comptes,
 * c'est-à-dire ce que chacun a vu constaté en affichant sa carte (voir onboarding.progress.js).
 */
import User from '../../models/User.js';
import { ONBOARDING_QUESTS } from '../../config/onboarding.js';
import { earnedQuests } from '../../utils/onboardingXp.js';
import { activeAccount, personAccount } from '../../utils/accounts.js';

/**
 * @param {{ centerId?: string }} [scope] - un centre, ou tous sans `centerId`
 * @returns {Promise<{ users: number, badges: number, quests: Array<{ id: string, xp: number, count: number }>,
 *   xp: Array<{ xp: number, count: number }> }>} `users` : les comptes comptés (vérifiés, actifs, hors comptes de service)
 */
export async function getOnboardingStatistics ({ centerId } = {}) {
    const users = await User.find({ registrationStatus: 'verified', ...activeAccount(), ...personAccount(), ...(centerId && { centerId }) })
        .select('onboarding')
        .lean();

    const questCounts = new Map(ONBOARDING_QUESTS.map(({ id }) => [id, 0]));
    const xpCounts = new Map();
    for (const user of users) {
        const done = earnedQuests(user.onboarding);
        done.forEach(({ id }) => questCounts.set(id, questCounts.get(id) + 1));
        const total = done.reduce((sum, quest) => sum + quest.xp, 0);
        xpCounts.set(total, (xpCounts.get(total) ?? 0) + 1);
    }

    return {
        users: users.length,
        badges: users.filter((user) => user.onboarding?.completedAt).length,
        quests: ONBOARDING_QUESTS.map(({ id, xp }) => ({ id, xp, count: questCounts.get(id) })),
        xp: [...xpCounts].sort(([a], [b]) => a - b).map(([xp, count]) => ({ xp, count })),
    };
}
