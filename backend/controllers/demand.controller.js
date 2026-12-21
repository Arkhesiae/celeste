import Demand from '../models/Demand.js';
import User from '../models/User.js';
import Rule from '../models/Rule.js';
import { findOrThrow } from '../utils/mongo.js';
import { sameId } from '../utils/ids.js';
import { assertDay, assertId, assertObject, isValidDate, isValidDateRange } from '../utils/validation.js';
import { AppError } from '../error/AppError.js';
import * as planningService from '../services/planning/index.js';
import * as demandService from '../services/demand/index.js';
import * as emailService from '../services/email/index.js';

const getCenterDemands = async (req, res, next) => {
    const { userId } = req.user;
    const { startDate, endDate } = req.body;

    try {
        if (!startDate || !endDate) {
            throw new AppError('Les dates sont requises', 400);
        }

        if (!isValidDateRange({ startDate, endDate })) {
            throw new AppError('Les dates sont invalides', 400);
        }

        const requests = await demandService.getDemands(userId, startDate, endDate);
        res.status(200).json(requests);
    } catch (err) {
        next(err);
    }
};

// Charge de demandes par jour (ouvertes / acceptées) : comptes seulement, pour la carte de chaleur du tableau de bord
const getDemandHeatmap = async (req, res, next) => {
    try {
        const { centerId } = req.params;
        const { startDate, endDate } = req.query;
        res.status(200).json(await demandService.getDemandHeatmap(centerId, startDate, endDate));
    } catch (err) {
        next(err);
    }
};

// Demandes postées par un utilisateur : lui-même ou l'administrateur de son centre (garde de la route)
const getUserDemands = async (req, res, next) => {
    try {
        const userId = assertId(req.params.userId, 'ID utilisateur');
        await findOrThrow(User, userId, { message: 'Utilisateur non trouvé' });
        res.status(200).json(await Demand.find({ posterId: userId }));
    } catch (err) {
        next(err);
    }
};

const getAllCenterDemands = async (req, res, next) => {
    const { centerId } = req.params;

    try {
        if (!centerId) {
            throw new AppError('L\'identifiant du centre est requis', 400);
        }


        const demands = await Demand.find({ centerId, deleted: false })
            .populate('posterId', 'name lastName email avatar personalData preferences.avatarFrame onboarding')
            .populate('accepterId', 'name lastName email avatar personalData preferences.avatarFrame onboarding')
            .populate('posterShift.shift')
            .populate('accepterShift.shift')
            .sort({ createdAt: -1 });

        res.status(200).json(demands);
    } catch (err) {
        next(err);
    }
};

const consultDemand = async (req, res, next) => {
    const { id: demandId } = req.params;
    const { userId } = req.user;

    try {
        if (!demandId) {
            throw new AppError('L\'identifiant de la demande est requis', 400);
        }

        const demand = await demandService.consultDemand(demandId, userId);
        res.status(200).json({ message: 'Demande consultée avec succès', demand });
    } catch (err) {
        next(err);
    }
};

const getCompatibility = async (req, res, next) => {
    const { id: demandId } = req.params;
    const { userId } = req.user;
    try {
        if (!demandId) {
            throw new AppError('L\'identifiant de la demande est requis', 400);
        }
        const data = await demandService.getCompatibility(demandId, userId);
        res.status(200).json(data);
    } catch (err) {
        next(err);
    }
};

const getDemand = async (req, res, next) => {
  try {
    res.status(200).json(await demandService.getDemandById(req.params.id));
  } catch (err) {
    next(err);
  }
};

const getAvailableUsers = async (req, res, next) => {
    const { id: demandId } = req.params;

    try {
        if (!demandId) {
            throw new AppError('L\'identifiant de la demande est requis', 400);
        }
        const demand = await findOrThrow(Demand, demandId, { message: 'Demande non trouvée' });
        if (demand.status !== 'open') {
            throw new AppError('Cette demande n\'est plus disponible', 400);
        }

        const userPool = await demandService.computeUserPool(demand);
        res.status(200).json({ userPool, totalUsers: userPool.length });
    } catch (err) {
        //console.error('Erreur lors du calcul du pool d\'utilisateurs:', err);
        next(err);
    }
};

const checkUserShift = async (req, res, next) => {
    const { date } = req.params;
    const { userId } = req.user;

    try {
        if (!date) {
            throw new AppError('La date est requise', 400);
        }

        if (!isValidDate(date)) {
            throw new AppError('La date est invalide', 400);
        }

        const userShift = await planningService.computeUserShifts(date, userId);
        const entry = userShift[0];
        // La même règle que le refus d'un remplacement (demand.acceptCheck.js)
        const hasShift = demandService.holdsWorkShift(entry);
        res.status(200).json({ hasShift, shift: userShift });
    } catch (err) {
        next(err);
    }
};

// Avant de publier : `date` = jour de la vacation, `cost` = l'option la plus chère de la demande
const getPointsForecast = async (req, res, next) => {
    try {
        const { date, cost } = req.query;
        if (!isValidDate(date)) {
            throw new AppError('La date est invalide', 400);
        }
        const points = typeof cost === 'string' && cost.trim() !== '' ? Number(cost) : NaN;
        if (!Number.isInteger(points) || points < 0) {
            throw new AppError('Nombre de points invalide', 400);
        }
        res.status(200).json(await demandService.getPointsForecast(req.user.userId, { day: date, cost: points }));
    } catch (err) {
        next(err);
    }
};

// ─── Mutations ────────────────────────────────────────────────────────────────

const createDemand = async (req, res, next) => {
    try {
        const { posterShift, comment, points = 0, acceptedSwitches = [], isTrueSwitch } = req.body;

        assertObject(posterShift, 'Vacation');
        assertDay(posterShift.date, 'Date de la vacation');

        const demand = await demandService.createDemand({
            posterId: req.user.userId,
            posterShift: { date: posterShift.date, selectedVariation: posterShift.selectedVariation },
            comment,
            points,
            acceptedSwitches,
            isTrueSwitch,
        });
        res.status(201).json(demand);

        // Notifications en arrière-plan, après la réponse
        const populatedDemand = await demand.populate([
            { path: 'posterId', select: 'name lastName email personalData.phoneNumber' },
            { path: 'posterShift.teamId', select: 'name' },
            { path: 'acceptedSwitches.shift', select: 'name default' },
        ]);

        const userPool = await demandService.computeUserPool(populatedDemand);
        if (userPool.length > 0) {
            // Tout de suite, ou par vagues de solde si le centre l'a choisi (règle « Envoi différé des demandes »)
            demandService.dispatchAvailableDemandMails(populatedDemand, userPool)
                .then(results => console.log(`📧 Notifications envoyées:`, results))
                .catch(error => console.error('❌ Erreur notifications:', error));
        }
    } catch (err) {
        next(err);
    }
};

// Mutations

const acceptDemand = async (req, res, next) => {
    const { id: demandId } = req.params;
    const { userId } = req.user;
    try {
        if (!demandId) {
            throw new AppError('Paramètres manquants', 400);
        }

        const result = await demandService.acceptDemand(demandId, userId, { confirmed: req.body?.confirmed === true });
        if (result.needsApproval) return res.status(409).json(result); // avertissements à confirmer
        const { demand, shift } = result;
        res.status(200).json({ message: 'Demande acceptée', demand, newShiftData: shift });
    } catch (err) {
        next(err);
    }
};

const swapShifts = async (req, res, next) => {
    const { id: demandId } = req.params;
    const { userId } = req.user;

    try {
        if (!demandId) {
            throw new AppError('Paramètres manquants', 400);
        }

        const result = await demandService.swapShifts(demandId, userId, { confirmed: req.body?.confirmed === true });
        if (result.needsApproval) return res.status(409).json(result); // avertissements à confirmer
        const { demand, acceptedShiftPoints, shift } = result;
        res.status(200).json({
            message: 'Switch enregistré',
            demand,
            acceptedShiftPoints,
            newShiftData: shift
        });
    } catch (err) {
        next(err);
    }
};

const withdrawFromDemand = async (req, res, next) => {
    const { id: demandId } = req.params;
    const { userId } = req.user;
    if (!demandId) {
        throw new AppError('Paramètres manquants', 400);
    }

    try {
        const result = await demandService.withdrawFromDemand(demandId, userId);
        res.status(200).json({
            message: 'Désistement enregistré',
            demand: result.updatedDemand,
            newShiftData: result.shift,
            cancelledIds: result.cancelledDemands.map((demand) => demand._id),   // les demandes qui en dépendaient
        });
    } catch (err) {
        next(err);
    }
};


const cancelDemand = async (req, res, next) => {
    const { id: demandId } = req.params;
    try {
        if (!demandId) {
            throw new AppError('Paramètres manquants', 400);
        }
        const result = await demandService.cancelDemand(demandId, { actorId: req.user.userId });
        res.status(200).json({
            message: 'Demande annulée avec succès',
            demand: result.initialCancel,
            shift: result.shift,
            cancelledIds: result.cancelledDemands.map((demand) => demand._id),   // elle et celles annulées en cascade
        });
    } catch (err) {
        next(err);
    }
};

const markInterest = async (req, res, next) => {
    try {
        const { id: demandId } = req.params;
        const { userId } = req.user;

        const demand = await findOrThrow(Demand, demandId, { message: 'Demande non trouvée' });
        const alreadyInterested = demand.interested.includes(userId);
        if (alreadyInterested) {
            demand.interested = demand.interested.filter(id => !sameId(id, userId));
        } else {
            demand.interested.push(userId);
        }

        await demand.save();
        res.status(200).json({
            message: alreadyInterested ? 'Intérêt retiré' : 'Intérêt ajouté',
            demand
        });
    } catch (err) {
        next(err);
    }
};


// Recatégoriser les demandes
const recategorizeDemands = async (req, res, next) => {
    try {
        const userId = req.user.userId;
        const { demandIds } = req.body;
        const categorizedDemands = await demandService.recategorizeDemands(demandIds, userId);
        res.status(200).json({ message: 'Substitutions recatégorisées avec succès', categorizedDemands });
    } catch (err) {
        next(err);
    }
};

const getCompatibleSwitches = async (req, res, next) => {
    try {
        const date = req.params.date;
        const userId = req.user.userId;
        // Le service raisonne en jours `YYYY-MM-DD` et ne convertit rien : le format se contrôle ici
        if (!isValidDate(date)) {
            throw new AppError('Date invalide (AAAA-MM-JJ attendu)', 400);
        }
        const compatibleShifts = await demandService.getCompatibleSwitches(date, userId);
        res.status(200).json(compatibleShifts);
    } catch (err) {
        next(err);
    }
};


const sendAdminEmail = async (req, res, next) => {
    const { id: demandId } = req.params;
    try {
        if (!demandId) {
            throw new AppError('Identifiant de la demande requis', 400);
        }

        const demand = await findOrThrow(Demand, demandId, { message: 'Demande non trouvée' });
        const rule = await Rule.findOne({ name: 'Mailing administration' });
        if (!rule) {
            throw new AppError('Règle de mailing non configurée', 404);
        }

        const centerId = demand.centerId;
        const ruleValue = rule.getValueForCenter(centerId);

        if (!ruleValue || !ruleValue.enabled) {
            throw new AppError('Le mailing automatique n\'est pas activé pour ce centre', 400);
        }

        const emails = ruleValue.emails || [];
        if (emails.length === 0) {
            throw new AppError('Aucune adresse e-mail configurée pour le mailing de ce centre', 400);
        }

        const populatedDemand = await Demand.findById(demandId).populate([
            { path: 'posterId', select: 'name lastName email personalData.phoneNumber' },
            { path: 'accepterId', select: 'name lastName email personalData.phoneNumber' },
            { path: 'centerId', select: 'name OACI' },
            { path: 'posterShift.shift', populate: { path: 'variations' } },
            { path: 'posterShift.selectedVariation' },
            { path: 'posterShift.teamId', select: 'name' },
            { path: 'accepterShift.shift', select: 'name' },
        ]);

        const result = await emailService.sendAdministrationRequestEmail(emails, populatedDemand);

        if (result && result.sent) {
            demand.mailStatus = 'sent';
            await demand.save();
            res.status(200).json({ message: 'E-mail envoyé aux administrateurs', demand });
        } else {
            throw new AppError(`Échec de l'envoi de l'e-mail: ${result?.error || 'Erreur inconnue'}`, 500);
        }
    } catch (err) {
        next(err);
    }
};

export {
    getCenterDemands,
    getUserDemands,
    getDemand,
    getAllCenterDemands,
    getDemandHeatmap,
    getPointsForecast,
    consultDemand,
    getCompatibility,
    getAvailableUsers,
    checkUserShift,
    createDemand,
    cancelDemand,
    acceptDemand,
    withdrawFromDemand,
    markInterest,
    swapShifts,
    recategorizeDemands,
    getCompatibleSwitches,
    sendAdminEmail,
};