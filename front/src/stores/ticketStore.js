// Modification importante (2026-11-29) :
//  - un chargement qui échoue lève désormais une erreur (avant, il passait pour réussi et le `catch` des pages ne servait jamais) ;
//    celui qui peut échouer en silence le dit à l'appel (`.catch(() => {})`) ;
//  - le chargement et les réponses en retard sont gérés par `useLatestRequest` (une réponse arrivée après la déconnexion est ignorée) ;
//  - les `try/catch` qui ne faisaient que relancer et deux actions jamais appelées (`createTicket`, `markReplySent`) sont supprimés.
import { defineStore, acceptHMRUpdate } from 'pinia';
import { computed, ref } from 'vue';
import { ticketService } from '@/services/ticketService';
import { useLatestRequest } from '@/composables/useLatestRequest';

export const useTicketStore = defineStore('ticket', () => {
  // État
  const tickets = ref([]);
  const requests = useLatestRequest();

  // Getters
  const unreadCount = computed(() => tickets.value.filter((ticket) => !ticket.isRead).length);

  const sortedTickets = computed(() =>
    [...tickets.value].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)),
  );

  // Lecture
  function fetchTickets() {
    return requests.run(
      () => ticketService.fetchTickets(),
      (data) => (tickets.value = data),
    );
  }

  // Écritures : la modification, puis la liste relue. Une relecture ratée ne fait pas échouer une modification déjà faite
  function changeThenReload(change) {
    return requests.track(async () => {
      const result = await change();
      await fetchTickets().catch((error) => console.error('Erreur lors de la relecture des tickets :', error));
      return result;
    });
  }

  const markAsRead = (ticketId) => changeThenReload(() => ticketService.markAsRead(ticketId));
  const deleteTicket = (ticketId) => changeThenReload(() => ticketService.deleteTicket(ticketId));
  const updateTicketStatus = (ticketId, status) =>
    changeThenReload(() => ticketService.updateTicketStatus(ticketId, status));
  const archiveTicket = (ticketId) => changeThenReload(() => ticketService.archiveTicket(ticketId));
  const restoreTicket = (ticketId) => changeThenReload(() => ticketService.restoreTicket(ticketId));

  function replyToTicket(ticketId, content) {
    return requests.track(async () => {
      const updatedTicket = await ticketService.sendTicketReply(ticketId, content);
      tickets.value = tickets.value.map((ticket) => (ticket._id === ticketId ? updatedTicket : ticket));
      return updatedTicket;
    });
  }

  // Fin de session
  function clearAccountData() {
    requests.cancel();
    tickets.value = [];
  }

  return {
    tickets,
    unreadCount,
    sortedTickets,
    loading: requests.isPending,
    fetchTickets,
    markAsRead,
    deleteTicket,
    replyToTicket,
    updateTicketStatus,
    archiveTicket,
    restoreTicket,
    clearAccountData,
  };
});

if (import.meta.hot) import.meta.hot.accept(acceptHMRUpdate(useTicketStore, import.meta.hot));
