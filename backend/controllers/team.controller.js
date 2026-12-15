import Team from '../models/Team.js';
import { isValidId } from '../utils/ids.js';
import { assertDay } from '../utils/validation.js';
import { AppError } from '../error/AppError.js';
import * as centerService from '../services/center/index.js';
import * as teamService from '../services/team/index.js';

// Créer une nouvelle équipe dans un centre
const createTeam = async (req, res, next) => {
    const { centerId } = req.params;   // POST /team/center/:centerId, déjà vérifié par authorizeCenterParam
    const { name } = req.body;
    try {
        await centerService.findLiveCenter(centerId);
        const newTeam = new Team({
            name: name,
            center: centerId,
        });

        await newTeam.save();

        res.status(201).json({ message: 'Team created successfully', team: newTeam });
    } catch (error) {
        console.error('Error creating team:', error);
        next(error);
    }
};

// Supprimer une équipe (logiquement) : sans `?confirmed=true`, rien n'est modifié et la réponse 409 détaille qui la perd et ce qui
// sera annulé
const deleteTeam = async (req, res, next) => {
    try {
        const { id } = req.params;
        if (!isValidId(id)) throw new AppError("ID d'équipe invalide", 400);
        if (req.query.confirmed !== 'true') {
            const impact = await teamService.previewTeamDeletion(id, { actor: req.user });
            return res.status(409).json({
                needsApproval: true,
                message: 'La suppression de cette équipe demande une confirmation.',
                ...impact,
            });
        }
        const result = await teamService.deleteTeam(id, { actor: req.user, acknowledgeShortage: req.query.acknowledgeShortage === 'true' });
        res.json({ message: 'Équipe supprimée avec succès', ...result });
    } catch (error) {
        next(error);
    }
};

// Récupérer les équipes d'un centre
const getTeamsByCenter = async (req, res, next) => {
    const { centerId: id } = req.params;

    console.log(id)

    if (!id) {
        throw new AppError('Les centre est requis', 400);
    }

    try {
        const teams = await Team.find({ center: id, deleted: false });
        res.json(teams || { message: 'No teams for this center' });
    } catch (error) {
        console.error('Error fetching teams for center:', error);
        next(error);
    }
};

// Route publique (inscription) : id et nom des équipes du centre, rien d'autre
const getPublicTeamsByCenter = async (req, res, next) => {
    try {
        const { publicCenterId: centerId } = req.params;
        if (!isValidId(centerId)) throw new AppError('ID de centre invalide.', 400);

        const teams = await Team.find({ center: centerId, deleted: false }).select('name order').sort({ order: 1 });
        res.json(teams.map(({ _id, name }) => ({ _id, name })));
    } catch (error) {
        next(error);
    }
};

// Récupérer toutes les équipes visibles par l'appelant : toutes pour le master, celles de son centre sinon
// (centre résolu par resolveCenterId)
const getAllTeams = async (req, res, next) => {
    try {
        const isMaster = req.user.adminType === 'master';
        if (!isMaster && !req.user.centerId) throw new AppError('Accès refusé. Aucun centre associé.', 403);

        const teams = await Team.find(isMaster ? { deleted: false } : { center: req.user.centerId, deleted: false });
        res.json(teams || { message: 'No teams' });
    } catch (error) {
        console.error('Error fetching teams:', error);
        next(error);
    }
};


// Grille d'une équipe (membres + renforts et leurs vacations) sur une courte période
const getTeamGrid = async (req, res, next) => {
    try {
        const { id } = req.params;
        const { startDate, endDate } = req.query;
        if (!isValidId(id)) throw new AppError("ID d'équipe invalide", 400);
        res.json(await teamService.getTeamGrid(id, startDate, endDate));
    } catch (error) {
        next(error);
    }
};

// Tableau de service : qui travaille un jour, par équipe puis par vacation
const getServiceBoard = async (req, res, next) => {
    try {
        const { centerId } = req.params;
        if (!isValidId(centerId)) throw new AppError('ID de centre invalide', 400);
        res.json(await teamService.getServiceBoard(centerId, assertDay(req.query.date)));
    } catch (error) {
        next(error);
    }
};

// Place une équipe à un jour de la rotation : { day (1..N), date (YYYY-MM-DD, aujourd'hui côté centre), swap? }
const setTeamCyclePosition = async (req, res, next) => {
    try {
        const { id } = req.params;
        const { day, date, swap, confirmed } = req.body;
        if (!isValidId(id)) throw new AppError("ID d'équipe invalide", 400);
        const result = await teamService.setTeamCyclePosition(id, {
            day: Number(day), date, swap: swap === true, confirmed: confirmed === true, actorId: req.user.userId,
        });
        if (result.needsApproval) return res.status(409).json(result);   // approbation requise : impact détaillé
        res.json(result);
    } catch (error) {
        next(error);
    }
};

// Mettre à jour le nom d'une équipe
const updateTeamName = async (req, res, next) => {
    const { id } = req.params;
    const { name } = req.body;
    try {
        await teamService.findLiveTeam(id);
        const team = await Team.findByIdAndUpdate(id, { name }, { new: true });
        res.json(team);
    } catch (error) {
        console.error('Erreur lors de la mise à jour du nom de l\'équipe:', error);
        next(error);
    }
};

/**
 * Met à jour l'ordre des équipes.
 * @param {Object} req - Requête HTTP
 * @param {Object} req.body - Corps de la requête
 * @param {Array<string>} req.body.teamIds - Liste ordonnée des IDs des équipes
 * @param {Object} res - Réponse HTTP
 */
const updateTeamsOrder = async (req, res, next) => {
    const { teamIds } = req.body;
    
    if (!Array.isArray(teamIds)) {
        throw new AppError('La liste des IDs d\'équipes est requise', 400);
    }

    try {
        await teamService.assertNoDeletedTeam(teamIds);
        // Mettre à jour l'ordre de chaque équipe
        const updatePromises = teamIds.map((teamId, index) => 
            Team.findByIdAndUpdate(teamId, { order: index }, { new: true })
        );

        await Promise.all(updatePromises);
        
        // Récupérer les équipes mises à jour
        const updatedTeams = await Team.find({ _id: { $in: teamIds } }).sort({ order: 1 });
        
        res.json(updatedTeams);
    } catch (error) {
        console.error('Erreur lors de la mise à jour de l\'ordre des équipes:', error);
        next(error);
    }
};

export {
    createTeam,
    deleteTeam,
    getTeamsByCenter,
    getPublicTeamsByCenter,
    getAllTeams,
    getTeamGrid,
    getServiceBoard,
    setTeamCyclePosition,
    updateTeamName,
    updateTeamsOrder
}; 