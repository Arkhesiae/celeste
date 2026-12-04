/**
 * Les quêtes et les XP d'un compte d'après ce qui y est noté (`User.onboarding`) : la règle est écrite ici, pour les statistiques et
 * pour la sérialisation d'un compte. La progression elle-même se constate dans services/onboarding/.
 */
import { ONBOARDING_QUESTS } from '../config/onboarding.js';

/** Les quêtes acquises : le badge les vaut toutes, sauf celles de saison */
export const earnedQuests = (onboarding) => {
    const noted = new Set(onboarding?.quests ?? []);
    return ONBOARDING_QUESTS.filter(({ id, special }) => noted.has(id) || (Boolean(onboarding?.completedAt) && !special));
};

export const onboardingXp = (onboarding) => earnedQuests(onboarding).reduce((total, quest) => total + quest.xp, 0);
