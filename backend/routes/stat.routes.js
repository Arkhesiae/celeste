import express from 'express';
import { verifyToken } from '../middleware/authMiddleware.js';
import { authorizeCenterParam } from '../middleware/centerAuth.js';
import * as statController from '../controllers/stat.controller.js';

const router = express.Router();

/**
 * Routes pour les statistiques de l'application (totaux uniquement : utilisateurs, centres, remplacements).
 * La racine est publique par conception : la page d'accueil (/landing) les affiche avant toute connexion. Elles ne renvoient que
 * des compteurs agrégés, jamais de données individuelles.
 */

// Route pour récupérer toutes les statistiques
router.get('/', statController.getStats);

// Toutes les routes ci-dessous exigent un utilisateur connecté (jeton valide, compte actif)
router.use(verifyToken);

// Les chiffres de l'appelant (profil) : pas d'identifiant dans l'adresse, c'est toujours lui
router.get('/me', statController.getMyStats);

// Chiffres d'un centre (tableau de bord) : ils nomment des personnes, donc membres du centre ou administrateur principal
router.get('/center/:centerId', authorizeCenterParam('centerId'), statController.getCenterStats);

export default router;
