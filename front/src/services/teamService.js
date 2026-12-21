/**
 * Service pour gérer les appels API liés aux équipes.
 * @module teamService
 */
import { apiFetch } from '../config/api';

export const teamService = {
  /**
   * Récupère toutes les équipes.
   * @returns {Promise<Array>} Liste des équipes.
   */
  async getTeams(centerId, { publicList = false } = {}) {
    // `publicList` : liste publique (id et nom seulement) pour le formulaire d'inscription, avant qu'un compte n'existe
    return apiFetch(publicList ? `/team/public/${centerId}` : `/team/${centerId}`, {
      method: 'GET',
    });
  },

  /**
   * Récupère toutes les équipes.
   * @returns {Promise<Array>} Liste des équipes.
   */
  async getAllTeams() {
    return apiFetch(`/team`, {
      method: 'GET',
    });
  },

  /**
   * Récupère une équipe par son ID.
   * @param {string} id - L'ID de l'équipe.
   * @returns {Promise<Object>} Les données de l'équipe.
   */
  async getTeamById(id) {
    return apiFetch(`/team/${id}`, {
      method: 'GET',
    });
  },

  /**
   * Crée une nouvelle équipe.
   * @param {Object} teamData - Les données de la nouvelle équipe.
   * @returns {Promise<Object>} L'équipe créée.
   */
  async createTeam({ centerId, ...teamData }) {
    return apiFetch(`/team/center/${centerId}`, {
      method: 'POST',
      body: JSON.stringify(teamData),
    });
  },

  /**
   * Met à jour une équipe.
   * @param {string} id - L'ID de l'équipe.
   * @param {Object} teamData - Les nouvelles données de l'équipe.
   * @returns {Promise<Object>} L'équipe mise à jour.
   */
  async renameTeam(id, teamData) {
    return apiFetch(`/team/${id}/name`, {
      method: 'PUT',
      body: JSON.stringify(teamData),
    });
  },

  /**
   * Supprime une équipe.
   * @param {string} id - L'ID de l'équipe à supprimer.
   * @returns {Promise<void>}
   */
  async deleteTeam(id, confirm = false, acknowledgeShortage = false) {
    const query = confirm ? `?confirmed=true${acknowledgeShortage ? '&acknowledgeShortage=true' : ''}` : '';
    return apiFetch(`/team/${id}${query}`, {
      method: 'DELETE',
    });
  },

  /**
   * Ajoute un membre à une équipe.
   * @param {string} teamId - L'ID de l'équipe.
   * @param {string} userId - L'ID de l'utilisateur à ajouter.
   * @returns {Promise<Object>} L'équipe mise à jour.
   */
  async assignToTeam(userId, teamData) {
    return apiFetch(`/user/${userId}/assign-team`, {
      method: 'POST',
      body: JSON.stringify(teamData),
    });
  },

  /**
   * Quitte son équipe à partir d'aujourd'hui. Sans `confirmed`, la réponse peut être `{ needsApproval: true, ... }` (409).
   */
  async leaveTeam(userId, confirmed = false) {
    return apiFetch(`/user/${userId}/leave-team`, {
      method: 'POST',
      body: JSON.stringify({ confirmed }),
    });
  },

  /**
   * Supprime une occurrence d'équipe. Sans `confirmed`, la réponse peut être `{ needsApproval: true, ... }`
   * (409) si des demandes ou entrées de calendrier seraient annulées.
   */
  async deleteTeamOccurrence(userId, occurrenceId, confirmed = false) {
    return apiFetch(`/user/${userId}/team-occurrences/${occurrenceId}${confirmed ? '?confirmed=true' : ''}`, {
      method: 'DELETE',
    });
  },

  /**
   * Place une équipe à un jour du tour de service : « à la date `date`, l'équipe est au jour `day` ».
   * @param {string} teamId
   * @param {{ day: number, date: string, swap?: boolean, confirmed?: boolean }} position - `date` : YYYY-MM-DD ;
   *   `swap` : échanger avec l'équipe qui occupe déjà ce jour ; `confirmed` : accepter l'annulation des demandes et entrées affectées
   * @returns {Promise<{ team: Object, swappedWith: string|null } | { needsApproval: true, message, teams, members }>}
   *   needsApproval : rien n'est modifié tant que l'impact (membres, demandes, entrées) n'est pas confirmé
   */
  async updateTeamCyclePosition(teamId, { day, date, swap = false, confirmed = false }) {
    return apiFetch(`/team/${teamId}/cycle-position`, {
      method: 'PUT',
      body: JSON.stringify({ day, date, swap, confirmed }),
    });
  },

  /**
   * Grille d'une équipe : membres (permanents et renforts) et leurs vacations / entrées par jour.
   * @param {string} teamId
   * @param {string} startDate - YYYY-MM-DD
   * @param {string} endDate - YYYY-MM-DD (7 jours maximum avec la date de début)
   * @returns {Promise<{ team, startDate, endDate, members: Array }>}
   */
  async getTeamGrid(teamId, startDate, endDate) {
    const params = new URLSearchParams({ startDate, endDate });
    return apiFetch(`/team/${teamId}/grid?${params}`, { method: 'GET' });
  },

  /**
   * Le tableau de service d'un jour : qui travaille, par équipe puis par vacation.
   * @param {string} centerId
   * @param {string} date - YYYY-MM-DD
   * @returns {Promise<{ date: string, teams: Array<{ team, shift, members: Array }> }>}
   */
  async getServiceBoard(centerId, date) {
    const params = new URLSearchParams({ date });
    return apiFetch(`/team/center/${centerId}/service-board?${params}`, { method: 'GET' });
  },

  /**
   * Met à jour l'ordre des équipes.
   * @param {Array<string>} teamIds - Liste ordonnée des IDs des équipes.
   * @returns {Promise<Array>} Liste mise à jour des équipes.
   */
  async updateTeamsOrder(teamIds) {
    return apiFetch(`/team/order`, {
      method: 'PUT',
      body: JSON.stringify({ teamIds }),
    });
  },
};
