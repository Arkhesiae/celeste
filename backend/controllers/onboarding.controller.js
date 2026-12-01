import * as onboardingService from '../services/onboarding/index.js';

/** La progression de l'appelant dans le parcours de découverte */
export const getMyProgress = async (req, res, next) => {
  try {
    res.json(await onboardingService.getOnboardingProgress(req.user.userId));
  } catch (error) {
    next(error);
  }
};
