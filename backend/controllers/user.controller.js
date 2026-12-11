import { MIN_PASSWORD_LENGTH } from '../config/auth.js';
import { WORK_CHECK_MAX_DAYS } from '../config/limits.js';
import { assertId, assertEmail, assertDay, assertPositiveInteger, assertObject, isValidDateRange } from '../utils/validation.js';
import { AppError } from '../error/AppError.js';
import { Temporal } from '@js-temporal/polyfill';
import * as userService from '../services/user/index.js';

/**
 * Utilisateurs : ce fichier lit et contrôle la requête, appelle le service (`services/user/`) et répond.
 *   user.create / user.list / user.account / user.profile / user.points / user.team / user.teamRead / user.teamTimeline / user.shifts
 *
 * Forme des réponses (les erreurs passent toutes par `next`, `errorHandler` les journalise et les met en forme) :
 *   - lecture (GET)      : la ressource elle-même (objet ou liste), sans enveloppe ;
 *   - écriture           : `{ message }`, plus la ressource concernée quand le client en a besoin (`user`, `preferences`, ...) ;
 *   - 409 `needsApproval` : aperçu des impacts d'un changement, à renvoyer avec `confirmed: true`.
 */

/** Texte obligatoire : chaîne non vide (espaces retirés) */
const requiredText = (value, label) => {
    if (typeof value !== 'string' || !value.trim()) {
        throw new AppError(`${label} requis`, 400);
    }
    return value.trim();
};

/** Données d'un nouveau compte, contrôlées ; ni `approved` ni `points` ne sont lus ici (voir les deux handlers) */
export const readNewUser = (body) => {
    const { name, lastName, email, password, centerId, team } = assertObject(body);
    if (typeof password !== 'string' || password.length < MIN_PASSWORD_LENGTH) {
        throw new AppError(`Le mot de passe doit contenir au moins ${MIN_PASSWORD_LENGTH} caractères`, 400);
    }
    return {
        name: requiredText(name, 'Prénom'),
        lastName: requiredText(lastName, 'Nom'),
        email: assertEmail(email),
        password,
        centerId: assertId(centerId, 'ID du centre'),
        team: assertId(team, 'ID de l\'équipe')
    };
};

// Inscription (route publique) : le compte démarre toujours en attente d'approbation, avec 0 point, quoi que dise le corps
const createUser = async (req, res, next) => {
    try {
        const user = await userService.createUserService({ ...readNewUser(req.body), approved: false, points: 0 });
        res.json({ message: 'Utilisateur créé avec succès.', user });
    } catch (err) {
        next(err);
    }
};

// Récupération de compte : `initiateAccountRecovery` (qui précède ce handler sur la route) a retrouvé l'ancien compte, le
// nouveau est donc approuvé d'emblée et reprend ses points
const createRecoveredUser = async (req, res, next) => {
    try {
        const { points } = req.body;
        if (!Number.isInteger(points)) {
            throw new AppError('Points invalides', 400);
        }
        const user = await userService.createUserService({ ...readNewUser(req.body), approved: true, points });
        res.json({ message: 'Utilisateur créé avec succès.', user });
    } catch (err) {
        next(err);
    }
};

// Vérifier la disponibilité d'un email
const checkEmailAvailability = async (req, res, next) => {
    try {
        res.json(await userService.checkEmailAvailability(assertEmail(req.body.email)));
    } catch (error) {
        next(error);
    }
};

// Obtenir tous les utilisateurs
const getAllUsers = async (req, res, next) => {
    try {
        res.json(await userService.getAllUsers(req.user));
    } catch (error) {
        next(error);
    }
};

// Obtenir un compte utilisateur par ID
const getUserById = async (req, res, next) => {
    try {
        res.json(await userService.getUserById(assertId(req.params.id, 'ID utilisateur')));
    } catch (error) {
        next(error);
    }
};

// Supprimer un compte utilisateur par ID
// Suppression définitive (administrateur principal, voir la route) : sans `?confirmed=true`, rien n'est modifié et la réponse 409
// détaille ce qui serait supprimé
const deleteUserById = async (req, res, next) => {
    try {
        const id = assertId(req.params.id, 'ID utilisateur');
        const actorId = req.user.userId;
        if (req.query.confirmed !== 'true') {
            const impact = await userService.previewUserDeletion(id, { actorId });
            return res.status(409).json({
                needsApproval: true,
                message: 'La suppression de ce compte est définitive. Confirmation requise.',
                impact,
            });
        }
        const result = await userService.deleteUserCompletely(id, { actorId });
        res.json({ message: 'Utilisateur supprimé avec succès', ...result });
    } catch (error) {
        next(error);
    }
};

// Désactivation (suppression « douce ») : sans `confirmed: true`, rien n'est modifié et la réponse 409 détaille les effets.
// Le droit d'agir sur ce compte-là est contrôlé par le service, à partir de l'appelant (jeton)
const deactivateUser = async (req, res, next) => {
    try {
        const id = assertId(req.params.id, 'ID utilisateur');
        if (req.body?.confirmed !== true) {
            const impact = await userService.previewUserDeactivation(id, { actor: req.user });
            return res.status(409).json({
                needsApproval: true,
                message: 'La désactivation de ce compte demande une confirmation.',
                impact,
            });
        }
        const result = await userService.deactivateUser(id, { actor: req.user });
        res.json({ message: 'Compte désactivé avec succès', ...result });
    } catch (error) {
        next(error);
    }
};

const reactivateUser = async (req, res, next) => {
    try {
        await userService.reactivateUser(assertId(req.params.id, 'ID utilisateur'), { actor: req.user });
        res.json({ message: 'Compte réactivé avec succès' });
    } catch (error) {
        next(error);
    }
};

// Approuver un utilisateur
const approveUser = async (req, res, next) => {
    try {
        const user = await userService.approveUser(assertId(req.params.id, 'ID utilisateur'));
        res.json({ message: 'Utilisateur approuvé avec succès', user });
    } catch (error) {
        next(error);
    }
};

// Rejeter la candidature d'un utilisateur en attente
const deletePendingUser = async (req, res, next) => {
    try {
        const user = await userService.rejectPendingUser(assertId(req.params.id, 'ID utilisateur'));
        res.json({ message: 'Candidature rejetée', user });
    } catch (error) {
        next(error);
    }
};

// Promouvoir un utilisateur en administrateur
const makeUserAdmin = async (req, res, next) => {
    try {
        await userService.makeUserLocalAdmin(assertId(req.params.id, 'ID utilisateur'));
        res.json({ message: 'Utilisateur promu administrateur local avec succès' });
    } catch (error) {
        next(error);
    }
};

// Retirer le statut administrateur d'un utilisateur
const removeUserAdmin = async (req, res, next) => {
    try {
        const result = await userService.removeUserAdmin(assertId(req.params.id, 'ID utilisateur'), { confirmed: req.body?.confirmed === true });
        if (result.needsApproval) return res.status(409).json(result); // dernier administrateur du centre : confirmation requise
        res.json({ message: 'Statut administrateur retiré avec succès' });
    } catch (error) {
        next(error);
    }
};

// Assigner un utilisateur à un centre
const assignUserToCenter = async (req, res, next) => {
    try {
        const result = await userService.assignUserToCenter(
            assertId(req.params.id, 'ID utilisateur'),
            assertId(req.body.centerId, 'ID du centre'),
            { confirmed: req.body.confirmed === true, actorId: req.user.userId }
        );
        if (result.needsApproval) return res.status(409).json(result); // approbation requise : impact détaillé
        res.json({ message: 'Utilisateur assigné avec succès au nouveau centre', ...result });
    } catch (error) {
        next(error);
    }
};

// Obtenir les utilisateurs d'un centre spécifique
const getUsersByCenter = async (req, res, next) => {
    try {
        res.json(await userService.getUsersByCenter(assertId(req.params.centerId, 'ID du centre'), req.user));
    } catch (error) {
        next(error);
    }
};

// Obtenir l'équipe actuelle d'un utilisateur
const getUserCurrentTeam = async (req, res, next) => {
    try {
        res.json(await userService.getUserCurrentTeam(assertId(req.params.memberId, 'ID utilisateur')));
    } catch (error) {
        next(error);
    }
};

// Obtenir les changements d'équipe d'un utilisateur
const getUserTeamOccurrences = async (req, res, next) => {
    try {
        res.json(await userService.getUserTeamOccurrences(assertId(req.params.id, 'ID utilisateur')));
    } catch (error) {
        next(error);
    }
};

// Obtenir les utilisateurs groupés par équipe
const getUsersAndGroupByTeam = async (req, res, next) => {
    try {
        const centerId = assertId(req.params.centerId, 'ID du centre');
        const { date } = req.query;
        res.json(await userService.getUsersGroupedByTeam(centerId, date ? assertDay(date) : undefined));
    } catch (error) {
        next(error);
    }
};

// Supprimer une occurrence d'équipe
const deleteTeamOccurrence = async (req, res, next) => {
    try {
        const id = assertId(req.params.id, 'ID utilisateur');
        const occurrenceId = assertId(req.params.occurrenceId, 'ID de l\'occurrence');
        const result = await userService.deleteTeamOccurrence(id, occurrenceId, { confirmed: req.query.confirmed === 'true', actorId: req.user.userId });
        if (result.needsApproval) return res.status(409).json(result); // approbation requise : impact détaillé
        res.json({ message: 'Occurrence supprimée avec succès', changes: result.changes });
    } catch (error) {
        next(error);
    }
};

// Quitter son équipe à partir d'aujourd'hui
const leaveTeam = async (req, res, next) => {
    try {
        const id = assertId(req.params.id, 'ID utilisateur');
        const result = await userService.leaveTeam(id, { confirmed: req.body?.confirmed === true, actorId: req.user.userId });
        if (result.needsApproval) return res.status(409).json(result); // approbation requise : impact détaillé
        res.json({ message: 'Vous avez quitté votre équipe', changes: result.changes });
    } catch (error) {
        next(error);
    }
};

// Assigner une équipe à un utilisateur
const assignTeamToUser = async (req, res, next) => {
    try {
        const id = assertId(req.params.id, 'ID utilisateur');
        const { confirmed, replaceOccurrenceId, ...newTeam } = assertObject(req.body);
        if (replaceOccurrenceId !== undefined) {
            assertId(replaceOccurrenceId, 'ID de l\'occurrence à remplacer');
        }
        const result = await userService.assignTeamToUser(id, newTeam, { confirmed: confirmed === true, replaceOccurrenceId, actorId: req.user.userId });
        if (result.needsApproval) return res.status(409).json(result); // approbation requise : impact détaillé
        res.json({ message: 'Équipe assignée avec succès', changes: result.changes });
    } catch (error) {
        next(error);
    }
};

// Obtenir les vacations d'un utilisateur
const getUserShiftsWithSubstitutions = async (req, res, next) => {
    try {
        const userId = assertId(req.params.id, 'ID utilisateur');
        const dates = { startDate: req.query.startDate, endDate: req.query.endDate };

        if (typeof dates.startDate !== 'string' || typeof dates.endDate !== 'string') {
            throw new AppError('startDate et endDate sont requis', 400);
        }
        if (!isValidDateRange({ startDate: dates.startDate.slice(0, 10), endDate: dates.endDate.slice(0, 10) })) {
            throw new AppError('Intervalle de dates invalide (format ou cohérence)', 400);
        }

        res.json(await userService.getUserShifts(dates, userId));
    } catch (error) {
        next(error);
    }
};

// Mettre à jour les préférences d'un utilisateur
const updateUserPreferences = async (req, res, next) => {
    try {
        const id = assertId(req.params.id, 'ID utilisateur');
        const preferences = await userService.updateUserPreferences(id, assertObject(req.body.preferences, 'Préférences'));
        res.json({ message: 'Préférences mises à jour avec succès', preferences });
    } catch (error) {
        next(error);
    }
};

// Obtenir les préférences d'un utilisateur
const getUserPreferences = async (req, res, next) => {
    try {
        res.json({ preferences: await userService.getUserPreferences(assertId(req.params.id, 'ID utilisateur')) });
    } catch (error) {
        next(error);
    }
};

// Obtenir le solde de points d'un utilisateur
const getPointsById = async (req, res, next) => {
    try {
        res.json({ points: await userService.getPoints(assertId(req.params.id, 'ID utilisateur')) });
    } catch (error) {
        next(error);
    }
};

// Contrôle du temps de travail d'une période (temps par jour, repos entre vacations, périodes de 7 jours) : `from` et `to`
const getUserWorkCheck = async (req, res, next) => {
    try {
        const id = assertId(req.params.id, 'ID utilisateur');
        const from = assertDay(req.query.from, 'Date de début');
        const to = assertDay(req.query.to, 'Date de fin');
        if (!isValidDateRange({ startDate: from, endDate: to })) {
            throw new AppError('La date de fin doit suivre la date de début', 400);
        }
        const days = Temporal.PlainDate.from(from).until(Temporal.PlainDate.from(to), { largestUnit: 'days' }).days + 1;
        if (days > WORK_CHECK_MAX_DAYS) {
            throw new AppError(`La période ne peut pas dépasser ${WORK_CHECK_MAX_DAYS} jours`, 400);
        }
        res.json(await userService.getWorkCheck(id, { from, to }));
    } catch (error) {
        next(error);
    }
};

// Effectue un transfert de points entre utilisateurs (l'émetteur est l'utilisateur connecté)
const transferPoints = async (req, res, next) => {
    try {
        const { toUserId, amount, description, scheduledDate } = req.body;
        // Refusé plutôt qu'ignoré : un virement demandé pour plus tard ne doit pas partir tout de suite
        if (scheduledDate) {
            throw new AppError('Les virements différés ne sont plus pris en charge', 400);
        }
        if (description !== undefined && typeof description !== 'string') {
            throw new AppError('Description invalide', 400);
        }
        const result = await userService.transferPoints({
            fromUserId: req.user.userId,
            toUserId: assertId(toUserId, 'ID du destinataire'),
            amount: assertPositiveInteger(amount, 'Montant'),
            description
        });
        res.json(result);
    } catch (error) {
        next(error);
    }
};

// Récupère l'historique des transferts de points d'un utilisateur (celui de l'adresse, voir la garde de la route)
const getTransactionHistory = async (req, res, next) => {
    try {
        const limit = req.query.limit === undefined ? 10 : assertPositiveInteger(req.query.limit, 'Limite');
        res.json(await userService.getTransferHistory(assertId(req.params.id, 'ID utilisateur'), limit));
    } catch (error) {
        next(error);
    }
};

// Mettre à jour l'avatar (le fichier est reçu et limité en taille par multer, avant ce contrôleur)
const updateAvatar = async (req, res, next) => {
    try {
        const avatar = await userService.updateAvatar(assertId(req.params.id, 'ID utilisateur'), req.file);
        res.json({ message: 'Avatar mis à jour avec succès', avatar });
    } catch (error) {
        next(error);
    }
};

// Mettre à jour l'email de l'utilisateur (l'identité vient du jeton)
const updateEmail = async (req, res, next) => {
    try {
        const user = await userService.updateEmail(req.user.userId, assertEmail(req.body.email));
        res.json({ message: 'Email mis à jour avec succès', user });
    } catch (error) {
        next(error);
    }
};

const updatePhone = async (req, res, next) => {
    try {
        const { phone } = req.body;
        if (typeof phone !== 'string' || !phone.trim()) {
            throw new AppError('Numéro de téléphone invalide', 400);
        }
        const user = await userService.updatePhone(req.user.userId, phone.trim());
        res.json({ message: 'Numéro de téléphone mis à jour avec succès', user });
    } catch (error) {
        next(error);
    }
};

const updateBirthDate = async (req, res, next) => {
    try {
        const user = await userService.updateBirthDate(req.user.userId, assertDay(req.body.birthDate, 'Date de naissance'));
        res.json({ message: 'Date de naissance mise à jour avec succès', user });
    } catch (error) {
        next(error);
    }
};

const deletePhone = async (req, res, next) => {
    try {
        const user = await userService.deletePhone(req.user.userId);
        res.json({ message: 'Numéro de téléphone supprimé avec succès', user });
    } catch (error) {
        next(error);
    }
};

// Récupérer les informations d'un utilisateur par email (route publique : écran de connexion)
const getUserInfoByEmail = async (req, res, next) => {
    try {
        res.json(await userService.getUserLoginInfo(assertEmail(req.params.email)));
    } catch (error) {
        next(error);
    }
};

// Liste des utilisateurs de développement (le rôle est contrôlé par le service)
const getDevListUsers = async (req, res, next) => {
    try {
        res.json(await userService.listDevUsers(req.query.role));
    } catch (error) {
        next(error);
    }
};

// Frise des équipes d'un centre : membres passés, actuels et à venir de chaque équipe (3 mois avant / 9 mois après par défaut)
const getTeamsTimeline = async (req, res, next) => {
    try {
        res.json(await userService.getCenterTeamsTimeline(assertId(req.params.centerId, 'ID du centre'), timelineWindow(req.query)));
    } catch (error) {
        next(error);
    }
};

// Frise des équipes d'un utilisateur : ses équipes (affectations permanentes et renforts) sur la fenêtre
const getUserTeamTimeline = async (req, res, next) => {
    try {
        res.json(await userService.getUserTeamTimeline(assertId(req.params.memberId, 'ID utilisateur'), timelineWindow(req.query)));
    } catch (error) {
        next(error);
    }
};

/** Fenêtre `from` / `to` facultative d'une frise ; chaque borne présente doit être une date valide */
const timelineWindow = ({ from, to }) => ({
    from: from ? assertDay(from, 'Date de début') : undefined,
    to: to ? assertDay(to, 'Date de fin') : undefined
});

export {
    getTeamsTimeline,
    getUserTeamTimeline,
    createUser,
    createRecoveredUser,
    getAllUsers,
    getUserById,
    deleteUserById,
    deactivateUser,
    reactivateUser,
    getPointsById,
    getUserWorkCheck,
    approveUser,
    deletePendingUser,
    makeUserAdmin,
    removeUserAdmin,
    assignUserToCenter,
    getUsersByCenter,
    getUserCurrentTeam,
    getUsersAndGroupByTeam,
    getUserTeamOccurrences,
    deleteTeamOccurrence,
    leaveTeam,
    assignTeamToUser,
    getUserShiftsWithSubstitutions,
    updateUserPreferences,
    getUserPreferences,
    transferPoints,
    getTransactionHistory,
    updateAvatar,
    checkEmailAvailability,
    updateEmail,
    updatePhone,
    updateBirthDate,
    getUserInfoByEmail,
    getDevListUsers,
    deletePhone
};
