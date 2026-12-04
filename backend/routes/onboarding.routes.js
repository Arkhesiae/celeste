import express from 'express';
import { isAdmin, verifyToken } from '../middleware/authMiddleware.js';
import { resolveCenterId } from '../middleware/centerAuth.js';
import * as onboardingController from '../controllers/onboarding.controller.js';

const router = express.Router();

// Toutes les routes exigent un utilisateur connecté (jeton valide, compte actif)
router.use(verifyToken);

// La progression de l'appelant : son adresse ne désigne personne
router.get('/', onboardingController.getMyProgress);

router.use(isAdmin);

// Combien de personnes ont acquis quoi : le centre de l'administrateur, tous pour l'administrateur principal
router.get('/statistics', resolveCenterId, onboardingController.getStatistics);

export default router;
