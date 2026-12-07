/**
 * Les quêtes et les XP d'un compte d'après ce qui y est noté (`User.onboarding`) : la règle est écrite ici, pour les statistiques et
 * pour la sérialisation d'un compte. La progression elle-même se constate dans services/onboarding/.
 */
import { ONBOARDING_QUESTS } from '../config/onboarding.js';

const STARTERS = ONBOARDING_QUESTS.filter((quest) => quest.starter);

/** La prise en main est-elle terminée ? Les autres quêtes sont alors déverrouillées. @param {Set<string>} noted */
export const hasFinishedStarters = (noted) => STARTERS.every(({ id }) => noted.has(id));

/**
 * Les quêtes acquises, les mêmes partout (carte, listes, cadres, statistiques) : le badge les vaut toutes, sauf celles de saison.
 * Sans lui, une quête hors prise en main notée ne compte qu'une fois celle-ci terminée : des comptes en ont de notées sans l'avoir
 * finie (avant que les autres quêtes soient verrouillées, ou quand une quête s'y ajoute).
 */
export const earnedQuests = (onboarding) => {
    const noted = new Set(onboarding?.quests ?? []);
    if (onboarding?.completedAt) return ONBOARDING_QUESTS.filter(({ id, special }) => !special || noted.has(id));
    const unlocked = hasFinishedStarters(noted);
    return ONBOARDING_QUESTS.filter(({ id, starter }) => noted.has(id) && (starter || unlocked));
};

export const onboardingXp = (onboarding) => earnedQuests(onboarding).reduce((total, quest) => total + quest.xp, 0);

/**
 * Ce qu'il faut ajouter à un compte envoyé au client pour dessiner son cadre de niveau : ses XP s'il a choisi de le montrer
 * (`preferences.avatarFrame`), rien sinon. La requête doit avoir lu `preferences.avatarFrame` et `onboarding`.
 */
export const avatarFrameOf = (user) =>
    user?.preferences?.avatarFrame ? { avatarFrameXp: onboardingXp(user.onboarding) } : {};
