import express from 'express';
import { verifyToken, isAdmin, isMasterAdmin } from '../middleware/authMiddleware.js';
import { authorizeCenter, authorizeCenterQuery } from '../middleware/centerAuth.js';
import * as ruleController from '../controllers/rule.controller.js';

const router = express.Router();

// Toutes les routes exigent un utilisateur connecté (jeton valide, compte actif) : aucun écran n'a besoin des règles avant la connexion
router.use(verifyToken);

// Toute route qui porte un `:centerId` : l'appelant fait partie de ce centre (sauf l'administrateur principal)
router.param('centerId', authorizeCenter);

// Lecture des règles d'un centre (?centerId=) : le sien, sauf pour l'administrateur principal
router.get('/', authorizeCenterQuery('centerId'), ruleController.getAllRules);

// À partir d'ici : administrateurs (local ou principal)
router.use(isAdmin);

// La valeur d'une règle pour un centre : la modifier, ou revenir à la valeur par défaut (le service refuse une règle verrouillée)
router.put('/center/:centerId/:name', ruleController.updateRule);
router.delete('/center/:centerId/:name', ruleController.deleteRuleOverride);

// À partir d'ici : administrateur principal uniquement
router.use(isMasterAdmin);

// La valeur par défaut d'une règle, pour tous les centres
router.put('/:name', ruleController.updateRule);

// Verrouillage / déverrouillage d'une règle
router.put('/:name/lock', ruleController.toggleLock);

export default router;
