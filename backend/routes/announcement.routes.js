import express from 'express';
import { verifyToken, isAdmin, isMasterAdmin } from '../middleware/authMiddleware.js';
import { authorizeCenter, resolveCenterId } from '../middleware/centerAuth.js';
import * as announcementController from '../controllers/announcement.controller.js';

const router = express.Router();

// Toutes les routes ci-dessous exigent un utilisateur connecté (jeton valide, compte actif)
router.use(verifyToken);

// Le centre d'une route `:centerId` est contrôlé ici, après les gardes de rôle
router.param('centerId', authorizeCenter);
// À partir d'ici : administrateurs (local ou principal)
router.use(isAdmin);

// Nombre de destinataires possibles : administrateurs
router.get('/users-count', announcementController.getUserCount);

// Envoi global (tous les centres) : administrateur principal uniquement
router.post('/send', isMasterAdmin, announcementController.sendAnnouncement);

// Envoi à un centre : son administrateur (ou le master). Le caractère « global » se déduit de la route, pas du corps
router.post('/center/:centerId/send', announcementController.sendAnnouncement);

// Historique et statistiques : administrateurs, chacun dans son périmètre (voir le contrôleur ; le master voit tout)
router.get('/history', resolveCenterId, announcementController.getHistory);
router.get('/stats', resolveCenterId, announcementController.getStats);

export default router;
