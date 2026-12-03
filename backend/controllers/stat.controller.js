import User from '../models/User.js';
import Center from '../models/Center.js';
import Demand from '../models/Demand.js';
import { personAccount } from '../utils/accounts.js';
import * as statService from '../services/stat/index.js';

/**
 * Contrôleur pour gérer les statistiques de l'application.
 * @module statController
 */
/**
 * Récupère toutes les statistiques de l'application.
 * @param {Object} req - La requête Express.
 * @param {Object} res - La réponse Express.
 */
export const getStats = async (req, res, next) => {
  try {
    // Compter le nombre total d'utilisateurs
    const totalUsers = await User.countDocuments(personAccount());
    
    // Compter le nombre total de centres
    const totalCenters = await Center.countDocuments();
    
    // Compter le nombre total de demandes
    const totalDemands = await Demand.countDocuments();

    res.json({
      success: true,
      data: {
        totalUsers,
        totalCenters,
        totalDemands
      }
    });
  } catch (error) {
    console.error('Erreur lors de la récupération des statistiques:', error);
    next(error);
  }
};

/** Les chiffres de l'appelant pour son profil */
export const getMyStats = async (req, res, next) => {
  try {
    res.json(await statService.getMyStats(req.user.userId));
  } catch (error) {
    next(error);
  }
};

/** Chiffres d'un centre pour son tableau de bord (le centre est contrôlé par la garde de la route) */
export const getCenterStats = async (req, res, next) => {
  try {
    res.json(await statService.getCenterStats(req.params.centerId, req.user.userId));
  } catch (error) {
    next(error);
  }
};
