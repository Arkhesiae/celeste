import express from 'express';
import { verifyToken, isAdmin } from '../middleware/authMiddleware.js';
import {
  authorizeCenter,
  authorizeBodyResourcesCenter,
  authorizeSelfOrCenterAdmin,
  authorizeDemandAccess,
  authorizeDemandPoster,
  authorizeDemandPosterOrAccepter,
} from '../middleware/centerAuth.js';
import { hasNoPendingCenterTransfer } from '../middleware/userStatus.js';
import Demand from '../models/Demand.js';
import * as demandController from '../controllers/demand.controller.js';

const router = express.Router();

// Toutes les routes ci-dessous exigent un utilisateur connecté (jeton valide, compte actif)
router.use(verifyToken);

// Toute route de ce fichier qui porte un `:id` désigne une demande : son centre est contrôlé une fois pour toutes, après les
// `router.use` déclarés plus bas (gardes de rôle, mutation en attente) et juste avant le contrôleur
router.param('id', authorizeDemandAccess);
router.param('centerId', authorizeCenter);
router.param('userId', authorizeSelfOrCenterAdmin('userId'));

// ── Lecture ──────────────────────────────────────────────────────────────────────────────────────────────────────────

// Demandes d'une période. POST bien que ce soit une lecture    : elle marque les demandes comme vues (effet de bord)
router.post('/center', demandController.getCenterDemands);

router.get('/center/:centerId/heatmap', demandController.getDemandHeatmap);
router.get('/center/:centerId/all', isAdmin, demandController.getAllCenterDemands);

// Demandes d'un utilisateur : lui-même ou l'administrateur de son centre. Aucun écran ne l'appelle encore : gardée pour un futur
// écran d'administration
router.get('/user/:userId', demandController.getUserDemands);

// Vérifications sur le planning de l'appelant
router.get('/check-shift/:date', demandController.checkUserShift);
// Les points de l'appelant face à une demande qu'il s'apprête à publier
router.get('/points-forecast', demandController.getPointsForecast);
router.get('/compatible-switches/:date', demandController.getCompatibleSwitches);

// POST bien que ce soit une lecture : le corps porte une liste d'ids, trop longue pour une URL ; toutes du centre de l'appelant
router.post(
  '/recategorize',
  authorizeBodyResourcesCenter(Demand, { bodyField: 'demandIds' }),
  demandController.recategorizeDemands,
);

// Une demande (:id, voir router.param)
router.get('/compatibility/:id', demandController.getCompatibility);
// Une demande avec ses vacations (la demande dont une autre dépend)
router.get('/:id', demandController.getDemand);
// POST : marque la demande comme vue (effet de bord)
router.post('/:id/consult', demandController.consultDemand);

// ── Modification : à partir d'ici, refusée à un utilisateur dont la mutation vers un autre centre est en attente ──
// (l'ordre compte : les lectures sont déclarées avant cette ligne et n'y passent pas)
router.use(hasNoPendingCenterTransfer);

router.post('/', demandController.createDemand);

router.post('/:id/interest', demandController.markInterest);
router.post('/:id/accept', demandController.acceptDemand);
router.post('/:id/swap', demandController.swapShifts);
router.post('/:id/cancel', authorizeDemandPoster, demandController.cancelDemand);
router.post('/:id/withdraw', demandController.withdrawFromDemand);
router.post('/:id/send-email', authorizeDemandPosterOrAccepter, demandController.sendAdminEmail);

export default router;
