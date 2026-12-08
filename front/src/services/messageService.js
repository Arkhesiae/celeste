import { apiFetch } from '../config/api';

export const messageService = {
  async fetchMessages() {
    return apiFetch(`/message`, {
      method: 'GET',
    });
  },

  async createMessage(messageData) {
    return apiFetch(`/message`, {
      method: 'POST',
      body: JSON.stringify(messageData),
    });
  },

  async markAsRead(messageId) {
    return apiFetch(`/message/${messageId}/read`, {
      method: 'PUT',
    });
  },

  async deleteMessage(messageId) {
    return apiFetch(`/message/${messageId}`, {
      method: 'DELETE',
    });
  },
};
