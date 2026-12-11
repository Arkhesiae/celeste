import express from 'express';
import multer from 'multer';
import fs from 'fs';
import { AVATARS_DIRECTORY } from '../config/paths.js';
import { AVATAR_MAX_BYTES } from '../config/limits.js';
import { verifyToken, isAdmin, isMasterAdmin } from '../middleware/authMiddleware.js';
import { authorizeCenter, authorizeSelfOrCenterAdmin, authorizeTargetUserCenter, resolveCenterId } from '../middleware/centerAuth.js';
import { hasNoPendingCenterTransfer } from '../middleware/userStatus.js';
import * as userController from '../controllers/user.controller.js';

const router = express.Router();

const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    // Dossier non suivi par git : multer ne le crée pas quand la destination est une fonction
    fs.mkdirSync(AVATARS_DIRECTORY, { recursive: true });
    cb(null, AVATARS_DIRECTORY)
  },
  filename: function (req, file, cb) {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9)
    cb(null, file.fieldname + '-' + uniqueSuffix + ".png")
  }
})

const upload = multer({
  storage: storage,
  limits: {
    fileSize: AVATAR_MAX_BYTES
  }
})

// Routes publiques (aucune authentification requise) : inscription et connexion en ont besoin avant qu'un compte existe
router.post('/create', userController.createUser);
router.post('/check-email', userController.checkEmailAvailability);
router.get('/info/:email', userController.getUserInfoByEmail);
router.get('/devlist', userController.getDevListUsers);

// Toutes les routes ci-dessous exigent un utilisateur connecté (jeton valide, compte actif)
router.use(verifyToken);

// Le nom du paramètre dit qui a accès (voir middleware/centerAuth.js) ; ces gardes passent après les gardes de rôle `router.use`
router.param('id', authorizeSelfOrCenterAdmin('id'));               // un compte : lui-même ou l'administrateur de son centre
router.param('memberId', authorizeTargetUserCenter('memberId'));    // ce que les collègues voient d'un compte
router.param('centerId', authorizeCenter);

// Routes pour les équipes (groupées par fonctionnalité)

router.get('/teams/:centerId', userController.getUsersAndGroupByTeam);
router.get('/teams/:centerId/timeline', userController.getTeamsTimeline);
router.get('/:memberId/team-timeline', userController.getUserTeamTimeline);
router.get('/center/:centerId', userController.getUsersByCenter);
router.get('/:memberId/current-team', userController.getUserCurrentTeam);
router.get('/:id/team-occurrences', userController.getUserTeamOccurrences);
router.delete('/:id/team-occurrences/:occurrenceId', hasNoPendingCenterTransfer, userController.deleteTeamOccurrence);
router.post('/:id/assign-team', hasNoPendingCenterTransfer, userController.assignTeamToUser);
router.post('/:id/leave-team', hasNoPendingCenterTransfer, userController.leaveTeam);

// Routes pour les shifts
router.get('/:id/get-shifts-with-substitutions', userController.getUserShiftsWithSubstitutions);   // ?startDate=&endDate=

// Routes pour les points et transactions
router.get('/:id/points', userController.getPointsById);
router.get('/:id/work-check', userController.getUserWorkCheck);
// Un virement part toujours du compte de l'appelant : son adresse ne désigne personne
router.post('/points/transfer', hasNoPendingCenterTransfer, userController.transferPoints);
router.get('/:id/transactions', userController.getTransactionHistory);

// Routes pour les préférences et profil utilisateur
router.get('/:id/preferences', userController.getUserPreferences);
router.put('/:id/preferences', userController.updateUserPreferences);
router.post('/:id/avatar', upload.single('avatar'), userController.updateAvatar);
router.post('/update-email', userController.updateEmail);
router.post('/update-phone', userController.updatePhone);
router.post('/update-birthDate', userController.updateBirthDate);
router.delete('/delete-phone', userController.deletePhone);

// Un compte : lui-même ou l'administrateur de son centre
router.get('/:id', userController.getUserById);

// À partir d'ici : administrateurs (local ou principal)
router.use(isAdmin);

// Gestion des comptes du centre
router.get('/', resolveCenterId, userController.getAllUsers);
router.post('/pending/:id/approve', userController.approveUser);
router.delete('/pending/:id', userController.deletePendingUser);
// Désactivation / réactivation : jamais soi-même, et le compte d'un administrateur est réservé au master (voir le service)
router.post('/:id/deactivate', hasNoPendingCenterTransfer, userController.deactivateUser);
router.post('/:id/reactivate', hasNoPendingCenterTransfer, userController.reactivateUser);

// À partir d'ici : administrateur principal uniquement
router.use(isMasterAdmin);

// Gestion des administrateurs et des comptes, tous centres
router.post('/:id/make-admin', userController.makeUserAdmin);
router.post('/:id/remove-admin', userController.removeUserAdmin);
router.delete('/:id', userController.deleteUserById);
router.post('/:id/assign-center', userController.assignUserToCenter);

export default router;
