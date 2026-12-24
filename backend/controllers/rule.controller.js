import { AppError } from '../error/AppError.js';
import * as ruleService from '../services/rule/index.js';

export const getAllRules = async (req, res, next) => {
  try {
    // Le contrôle du centre demandé est fait par `authorizeCenterQuery` (route). Hors administrateur principal, on répond pour le centre de
    // l'appelant même si la requête n'en nomme aucun, et sans les valeurs que les autres centres ont données à chaque règle (`adminValues`).
    const isMaster = req.user.isAdmin && req.user.adminType === 'master';
    const centerId = req.query.centerId || (isMaster ? undefined : req.user.centerId);
    const rules = await ruleService.getAllRules(centerId);
    res.status(200).json(
      isMaster
        ? rules
        : rules.map((rule) => {
            const own = { ...rule };
            delete own.adminValues;
            return own;
          }),
    );
  } catch (error) {
    next(error);
  }
};

export const updateRule = async (req, res, next) => {
  try {
    // Sans centre dans l'adresse (route réservée à l'administrateur principal) : la valeur par défaut
    const { name, centerId } = req.params;
    const { value, mode } = req.body;

    const updatedRule = await ruleService.updateRule(centerId, name, { value, mode });
    res.status(200).json(updatedRule);
  } catch (error) {
    next(error);
  }
};

export const toggleLock = async (req, res, next) => {
  try {
    const { name } = req.params;
    const { locked } = req.body;

    if (typeof locked !== 'boolean') {
      throw new AppError('locked status (boolean) is required', 400);
    }

    const rule = await ruleService.toggleLock(name, locked);
    res.status(200).json(rule);
  } catch (error) {
    next(error);
  }
};

export const deleteRuleOverride = async (req, res, next) => {
  try {
    const { name, centerId } = req.params;

    const updatedRule = await ruleService.deleteOverride(centerId, name);
    res.status(200).json(updatedRule);
  } catch (error) {
    next(error);
  }
};

