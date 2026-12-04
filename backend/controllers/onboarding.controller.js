import { AppError } from '../error/AppError.js';
import * as onboardingService from '../services/onboarding/index.js';

/** La progression de l'appelant dans le parcours de découverte */
export const getMyProgress = async (req, res, next) => {
  try {
    res.json(await onboardingService.getOnboardingProgress(req.user.userId));
  } catch (error) {
    next(error);
  }
};

/** Les statistiques du parcours : tous les centres pour l'administrateur principal, sinon le sien */
export const getStatistics = async (req, res, next) => {
  try {
    const isMaster = req.user.adminType === 'master';
    if (!isMaster && !req.user.centerId) throw new AppError('Aucun centre associé à ce compte.', 400);
    res.json(await onboardingService.getOnboardingStatistics(isMaster ? {} : { centerId: req.user.centerId }));
  } catch (error) {
    next(error);
  }
};
