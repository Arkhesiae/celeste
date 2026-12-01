// Modification importante (2026-11-29) : les tickets sont lus avec Pinia Colada ; le store `ticketStore` n'existe plus.
import { computed } from 'vue';
import { defineQuery, defineQueryOptions, useQuery } from '@pinia/colada';
import { ticketService } from '@/services/ticketService';
import { useAuthStore } from '@/stores/authStore';
import { firstLoad, KEYS, listOf, useWrite } from '@/queries/shared';

export const ticketsQuery = defineQueryOptions({
  key: KEYS.tickets,
  query: () => ticketService.fetchTickets(),
});

/** Les tickets (administrateurs seulement), partagés par la barre d'application et les pages d'administration */
export const useTickets = defineQuery(() => {
  const authStore = useAuthStore();
  const query = useQuery(() => ({ ...ticketsQuery, enabled: !!authStore.userData.isAdmin }));
  const tickets = listOf(query);
  return {
    ...query,
    loading: firstLoad(query),
    tickets,
    sortedTickets: computed(() => [...tickets.value].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))),
    unreadCount: computed(() => tickets.value.filter((ticket) => !ticket.isRead).length),
  };
});

export function useTicketActions() {
  const write = (action) => useWrite(action, [KEYS.tickets]);
  return {
    // Possible sans connexion ; connecté, il peut valider la quête « assistance » du parcours de découverte
    createTicket: useWrite((ticket) => ticketService.createTicket(ticket), [KEYS.tickets, KEYS.onboarding]),
    markAsRead: write((ticketId) => ticketService.markAsRead(ticketId)),
    deleteTicket: write((ticketId) => ticketService.deleteTicket(ticketId)),
    replyToTicket: write((ticketId, content) => ticketService.sendTicketReply(ticketId, content)),
    updateTicketStatus: write((ticketId, status) => ticketService.updateTicketStatus(ticketId, status)),
    archiveTicket: write((ticketId) => ticketService.archiveTicket(ticketId)),
    restoreTicket: write((ticketId) => ticketService.restoreTicket(ticketId)),
  };
}
