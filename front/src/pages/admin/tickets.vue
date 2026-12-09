<template>
  <v-container>
    <MainTitle title="Tickets" :subtitle="`${unreadCount} ticket(s) non lu(s)`">
      <template #actions>
        <div class="d-flex ga-2 align-center">
          <div class="d-flex align-center ga-2 btn-group">
            <v-btn
              value="active"
              size="small"
              color="surfaceContainer"
              :class="activeView === 'active' ? 'btn-active' : ''"
              variant="flat"
              rounded="lg"
              @click="activeView = 'active'"
            >
              Actifs
            </v-btn>
            <v-btn
              value="archived"
              size="small"
              :class="activeView === 'archived' ? 'btn-active' : ''"
              variant="flat"
              color="surfaceContainer"
              rounded="lg"
              @click="activeView = 'archived'"
            >
              Archivés
            </v-btn>
          </div>

        </div>
      </template>
    </MainTitle>

    <v-row>
      <v-col cols="12">
        <v-card class="py-6 pa-0" color="transparent" flat>
          <!-- Les filtres de toutes les listes (FilterChipGroup, comme la page des demandes) : le statut avec la recherche, puis le type -->
          <div class="d-flex flex-column ga-2 mb-4">
            <FilterChipGroup
              v-model="filters.status"
              v-model:search="filters.search"
              :filters="statusFilters"
              searchable
              search-label="Rechercher un ticket"
            />
            <FilterChipGroup v-model="typeFilter" :filters="typeFilters" />
          </div>

          <!-- Router view pour les sous-pages avec transition -->
          <router-view v-slot="{ Component, route }">
            <transition :name="route.meta.transition || 'fade'" mode="out-in">
              <component
                :is="Component"
                :key="route.path"
                :filters="filters"
                :loading="loading"
                @open-ticket="openTicketDetails"
              />
            </transition>
          </router-view>
        </v-card>
      </v-col>
    </v-row>

    <!-- Dialog de détails du ticket -->
    <TicketDetails
      v-model="ticketDialog"
      :ticket-id="selectedTicket?._id"
      @close="ticketDialog = false"
      @delete-ticket="confirmDelete"
      @archive-ticket="handleArchive"
      @restore-ticket="handleRestore"
    />

    <!-- Dialog de confirmation de suppression -->
    <BaseDialog v-model="deleteDialog" title="Confirmer la suppression" icon="mdi-delete-outline" max-width="400">
      <p class="text-body-medium text-center">Êtes-vous sûr de vouloir supprimer ce ticket ?</p>

      <template #actions>
        <v-spacer />
        <v-btn variant="text" @click="deleteDialog = false">Annuler</v-btn>
        <v-btn color="error" :loading="deleting" @click="confirmDeleteAction">Supprimer</v-btn>
      </template>
    </BaseDialog>
  </v-container>
</template>

<script setup>
definePage({
  name: 'tickets',
  path: '/admin/tickets',
  meta: {
    layout: 'alternative',
  },
});

import { useTickets, useTicketActions } from '@/queries/tickets';
import { useAuthStore } from '@/stores/authStore';
import { useSnackbarStore } from '@/stores/snackbarStore';

const { unreadCount, loading, refresh: refreshTickets } = useTickets();
const { markAsRead: markTicketAsRead, deleteTicket, archiveTicket, restoreTicket } = useTicketActions();
const authStore = useAuthStore();
const router = useRouter();
const route = useRoute();
const snackbarStore = useSnackbarStore();


// États
const ticketDialog = ref(false);
const deleteDialog = ref(false);
const selectedTicket = ref(null);
const ticketToDelete = ref(null);
const deleting = ref(false);
const activeView = ref('active');

const filters = ref({
  type: null,
  status: 'all',
  search: '',
});

const statusFilters = [
  { value: 'all', label: 'Tous' },
  { value: 'in_progress', label: 'En cours' },
  { value: 'done', label: 'Traités' },
  { value: 'closed', label: 'Fermés' },
];
const typeFilters = [
  { value: 'all', label: 'Tous les types' },
  { value: 'assistance', label: "Demandes d'assistance" },
  { value: 'review', label: 'Bugs signalés' },
  { value: 'other', label: 'Autres' },
];
// Les sous-pages lisent `filters.type` à `null` pour « tous » ; la chip « Tous les types » a besoin d'une valeur
const typeFilter = computed({
  get: () => filters.value.type ?? 'all',
  set: (value) => {
    filters.value.type = value === 'all' ? null : value;
  },
});

// Méthodes
const openTicketDetails = (ticket) => {
  selectedTicket.value = ticket;
  ticketDialog.value = true;
  if (!ticket.isRead) {
    markAsRead(ticket._id);
  }
};

const markAsRead = async (ticketId) => {
  try {
    await markTicketAsRead(ticketId);
  } catch {
    snackbarStore.showNotification('Erreur lors du marquage du ticket', 'error', 'mdi-alert-circle');
  }
};

const confirmDelete = (ticket) => {
  ticketToDelete.value = ticket;
  deleteDialog.value = true;
  ticketDialog.value = false;
};

const confirmDeleteAction = async () => {
  if (!ticketToDelete.value) return;

  deleting.value = true;
  try {
    await deleteTicket(ticketToDelete.value._id);
    snackbarStore.showNotification('Ticket supprimé', 'onPrimary', 'mdi-delete');
    deleteDialog.value = false;
  } catch {
    snackbarStore.showNotification('Erreur lors de la suppression du ticket', 'error', 'mdi-alert-circle');
  } finally {
    deleting.value = false;
    ticketToDelete.value = null;
  }
};

const handleArchive = async (ticket) => {
  try {
    await archiveTicket(ticket._id);
    snackbarStore.showNotification('Ticket archivé', 'success', 'mdi-archive');
    ticketDialog.value = false;
  } catch (error) {
    snackbarStore.showNotification(
      error.message || "Erreur lors de l'archivage du ticket",
      'error',
      'mdi-alert-circle',
    );
  }
};

const handleRestore = async (ticket) => {
  try {
    await restoreTicket(ticket._id);
    snackbarStore.showNotification('Ticket restauré', 'success', 'mdi-archive-arrow-up');
    ticketDialog.value = false;
  } catch (error) {
    snackbarStore.showNotification(
      error.message || 'Erreur lors de la restauration du ticket',
      'error',
      'mdi-alert-circle',
    );
  }
};

// Navigation selon la vue active
watch(activeView, (newView) => {
  const targetPath = newView === 'archived' ? '/admin/tickets/archived' : '/admin/tickets';
  if (route.path !== targetPath) {
    router.push(targetPath);
  }
});

// Lifecycle
onMounted(async () => {
  if (!authStore.userData.isAdmin) {
    router.push('/dashboard');
    return;
  }

  // Définir la vue active selon la route
  if (route.path === '/admin/tickets/archived') {
    activeView.value = 'archived';
  }

  try {
    await refreshTickets(true);
  } catch {
    snackbarStore.showNotification('Erreur lors du chargement des tickets', 'error', 'mdi-alert-circle');
  }
});
</script>

<style scoped>
.btn-group {
  gap: 8px;
  padding: 4px;
  border-radius: 12px;
  background-color: rgba(var(--v-theme-surfaceContainer), 0.5);
}

.btn-active {
  background-color: rgba(var(--v-theme-surfaceContainerHighest), 1) !important;
  box-sizing: border-box;
}

/* Transition pour le router-view */
.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.2s ease;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}
</style>
