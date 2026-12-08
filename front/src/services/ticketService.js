import { apiFetch } from '@/config/api';

export const ticketService = {
  async createTicket(ticketData) {
    return apiFetch(`/ticket/create`, {
      method: 'POST',
      body: JSON.stringify(ticketData),
    });
  },

  async markAsRead(ticketId) {
    return apiFetch(`/ticket/${ticketId}/read`, {
      method: 'PUT',
    });
  },

  async deleteTicket(ticketId) {
    return apiFetch(`/ticket/${ticketId}`, {
      method: 'DELETE',
    });
  },

  async updateTicketStatus(id, ticketStatus) {
    return apiFetch(`/ticket/status/${id}`, {
      method: 'POST',
      body: JSON.stringify({ ticketStatus }),
    });
  },

  async markReplySent(ticketId) {
    return apiFetch(`/ticket/${ticketId}/reply-sent`, {
      method: 'PUT',
    });
  },

  async sendTicketReply(ticketId, content) {
    return apiFetch(`/ticket/${ticketId}/reply`, {
      method: 'POST',
      body: JSON.stringify({ content }),
    });
  },

  async fetchTickets(archived = false) {
    return apiFetch(`/ticket?archived=${archived}`, {
      method: 'GET',
    });
  },

  async archiveTicket(ticketId) {
    return apiFetch(`/ticket/${ticketId}/archive`, {
      method: 'PUT',
    });
  },

  async restoreTicket(ticketId) {
    return apiFetch(`/ticket/${ticketId}/restore`, {
      method: 'PUT',
    });
  },
};
