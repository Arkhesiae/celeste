import express from 'express';
import { verifyToken } from '../middleware/authMiddleware.js';
import * as onboardingController from '../controllers/onboarding.controller.js';

const router = express.Router();

// Toutes les routes exigent un utilisateur connecté (jeton valide, compte actif)
router.use(verifyToken);

// La progression de l'appelant : son adresse ne désigne personne
router.get('/', onboardingController.getMyProgress);

export default router;
