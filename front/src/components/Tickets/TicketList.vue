<template>
  <v-list v-if="!loading" bg-color="transparent" class="ticket-list pa-0 ma-0">
    <div v-for="(ticket, index) in tickets">
      <v-list-item rounded="lg" class="py-3 ticket-item" @click="$emit('open-ticket', ticket)">
        <div class="d-flex align-center justify-space-between ga-1">
          <div class="d-flex align-start ga-1 flex-column min-width-0">
            <div class="d-flex align-center w-100 ga-1">
              <div class="d-flex align-center w-100 flex-wrap ga-1">
                <div class="d-flex align-center w-100 ga-1">
                  <div class="d-flex align-center ga-1 icon-container">
                    <v-icon size="12" :icon="getTicketIcon(ticket.type)" color="primary" />
                  </div>
                  <span class="title text-body-large">{{ ticket.title }}</span>

                  <div v-if="ticket.replySent" class="">
                    <v-chip size="x-small" color="done" prepend-icon="mdi-check" variant="tonal" rounded="lg">
                      Réponse
                    </v-chip>
                  </div>
                </div>

                <!-- Chips avec responsive design -->
                <div class="d-flex align-center ga-1">
                  <div class="pr-16 align-center d-flex ga-1">
                    <v-chip v-if="ticket.adminType === 'local' && !xs" size="x-small" rounded="lg" color="primary">
                      Local
                    </v-chip>

                    <v-chip v-if="ticket.centerId?.name" size="x-small" rounded="lg" color="onBackground">
                      {{ ticket.centerId?.name }}
                    </v-chip>
                  </div>
                </div>
              </div>
            </div>
            <div class="subtitle-container mt-1">
              <div class="d-flex align-center opacity-50 text-email">
                <v-icon size="small" class="mr-1"> mdi-email-outline </v-icon>
                {{ ticket.senderEmail }}
              </div>
            </div>
          </div>

          <div
            class="d-flex align-end justify-space-between flex-0-0 h-100 flex-column ga-1"
            :class="smAndDown ? 'mr-2' : ''"
          >
            <TicketStatus v-if="!smAndDown" :ticket-id="ticket._id" :status="ticket.status" :prepend-icon="true" />

            <MobileStatusChip v-if="smAndDown" :status="ticket.status" @click.stop="openSelector(ticket._id)" />

            <div class="d-flex align-center ga-0">
              <v-chip
                size="x-small"
                variant="tonal"
                class="opacity-50"
                color="onSurface"
                :prepend-icon="xs ? undefined : 'mdi-clock-outline'"
                rounded="lg"
              >
                {{ xs ? formatDateExtraShort(ticket.createdAt) : formatDateShort(ticket.createdAt) }}
              </v-chip>
            </div>
          </div>
        </div>
      </v-list-item>
      <v-divider v-if="index < tickets.length - 1" opacity="0.1"></v-divider>
    </div>
    <v-list-item v-if="tickets.length === 0" class="text-center py-4">
      <div class="d-flex justify-center mb-2"><UndrawEmptyMailbox class="art-illustration art-illustration--static" style="width: 140px" /></div>
      <v-list-item-title class="text-grey"> Aucun ticket trouvé </v-list-item-title>
    </v-list-item>
  </v-list>
  <v-progress-circular v-else indeterminate color="primary" class="ma-4" />
  <!-- Selector -->
  <v-dialog v-model="showSelector" width="300">
    <EntitySelector
      v-model="selectedTicketStatus"
      title="Mettre à jour le statut"
      :items="statusOptions"
      item-subtitle="subtitle"
      item-key="value"
      item-title="label"
      @update:model-value="updateStatus"
    />
  </v-dialog>

  <!-- Progress Circular -->
</template>

<script setup>
import { useDisplay } from 'vuetify';
import { useTickets, useTicketActions } from '@/queries/tickets';
const { smAndDown, xs } = useDisplay();

const { tickets: allTickets } = useTickets();
const { updateTicketStatus } = useTicketActions();

defineProps({
  tickets: {
    type: Array,
    required: true,
  },
  loading: {
    type: Boolean,
    default: false,
  },
});

defineEmits(['open-ticket', 'mark-read']);

const selectedTicketStatus = ref(null);
const selectedTicket = ref(null);
const showSelector = ref(false);

const openSelector = (ticketId) => {
  selectedTicket.value = ticketId;
  showSelector.value = true;
  selectedTicketStatus.value = { value: allTickets.value.find((ticket) => ticket._id === ticketId).status };
};

const statusOptions = [
  { value: 'new', label: 'A traiter', subtitle: 'Nouveau ticket' },
  { value: 'in_progress', label: 'En cours', subtitle: 'En cours de traitement' },
  { value: 'closed', label: 'Fermé', subtitle: 'Fermé' },
];

const updateStatus = async (newStatus) => {
  try {
    await updateTicketStatus(selectedTicket.value, newStatus.value);

    showSelector.value = false;
  } catch (error) {
    console.error('Erreur lors de la mise à jour du statut : ' + error);
  }
};

const ticketTypes = [
  { title: "Demande d'assistance", value: 'assistance' },
  { title: 'Signaler un bug', value: 'review' },
  { title: 'Autre', value: 'other' },
];

const getTicketIcon = (type) => {
  switch (type) {
    case 'assistance':
      return 'mdi-help-circle';
    case 'review':
      return 'mdi-bug';
    default:
      return 'mdi-email';
  }
};

const getTicketColor = (type) => {
  switch (type) {
    case 'assistance':
      return 'onBackground';
    case 'review':
      return 'onBackground';
    default:
      return 'primary';
  }
};

// const getTicketTypeLabel = (type) => {
//   const found = ticketTypes.find(t => t.value === type);
//   return found ? found.title : type;
// };

// const getTicketTypeLabelShort = (type) => {
//   switch (type) {
//     case 'assistance':
//       return 'Assistance';
//     case 'review':
//       return 'Bug';
//     case 'other':
//       return 'Autre';
//     default:
//       return type;
//   }
// };

// const getCenterShortName = (centerName) => {
//   if (!centerName) return '';
//   // Prendre les premières lettres ou utiliser un acronyme
//   return centerName.length > 8
//     ? centerName.substring(0, 8) + '...'
//     : centerName;
// };

// const formatDate = (date) => {
//   return new Date(date).toLocaleDateString('fr-FR', {
//     day: '2-digit',
//     month: '2-digit',
//     year: 'numeric',
//     hour: '2-digit',
//     minute: '2-digit'
//   });
// };

const formatDateShort = (date) => {
  return new Date(date).toLocaleDateString('fr-FR', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
};

const formatDateExtraShort = (date) => {
  return new Date(date).toLocaleDateString('fr-FR', {
    day: '2-digit',
    month: '2-digit',
  });
};
</script>

<style scoped>
.ticket-item {
  border-radius: 16px !important;
  transition: all 0.2s ease;
  /* background-color: rgba(var(--v-theme-surfaceContainerHigh), 0.5); */
  border: 1px solid rgba(var(--v-theme-surfaceContainerHigh), 0.1);
}

.ticket-item:hover {
  background-color: rgba(var(--v-theme-surfaceVariant), 0.1);
}

.unread {
  background-color: rgba(var(--v-theme-surfaceContainerHighest), 0.5);
  border-color: rgba(var(--v-theme-primary), 0.1);
}

.icon-container {
  width: 24px;
  height: 24px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 10px;
  background-color: rgba(var(--v-theme-surfaceContainerHigh), 1);
}

.title {
  min-width: 0;
  font-size: 0.875rem !important;
  font-weight: 500;
  line-height: 1.4 !important;

  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.cursor-pointer {
  cursor: pointer;
}

.hover-underline:hover {
  text-decoration: underline;
}

/* Responsive adjustments */
@media (max-width: 599px) {
  .ticket-item {
    padding: 8px !important;
  }

  .title {
    font-size: 0.75rem !important;
    line-height: 1.2 !important;
  }

  .id {
    font-size: 0.75rem !important;
  }
}

.min-width-0 {
  min-width: 0 !important;
}

.text-email {
  font-size: 0.75rem !important;
}

.id {
  opacity: 0.5;
  font-size: 0.75rem !important;
}

/* Ensure chips wrap properly on small screens */
.v-list-item-title .d-flex.flex-wrap {
  flex-wrap: wrap;
  gap: 4px;
}
</style>
