<template>
  <v-menu>
    <template #activator="{ props: activatorProps }">
      <v-chip
        v-bind="activatorProps"
        size="x-small"
        :variant="isDarkTheme ? 'outlined' : 'tonal'"
        rounded="lg"
        :color="current.color"
        class="cursor-pointer"
        @click.stop
      >
        <v-icon v-if="prependIcon" size="small" class="mr-1"> mdi-chevron-down </v-icon>
        {{ current.label }}
      </v-chip>
    </template>
    <v-list>
      <v-list-item
        v-for="statusOption in TICKET_STATUSES"
        :key="statusOption.value"
        @click="updateStatus(statusOption.value)"
      >
        <v-list-item-title>{{ statusOption.label }}</v-list-item-title>
      </v-list-item>
    </v-list>
  </v-menu>
</template>

<script setup>
import { useTicketActions } from '@/queries/tickets';
import { useSnackbarStore } from '@/stores/snackbarStore';
import { TICKET_STATUSES, ticketStatus } from '@/utils/ticketLabels';
import { useTheme } from 'vuetify';

const { updateTicketStatus } = useTicketActions();
const snackbarStore = useSnackbarStore();
const theme = useTheme();

const isDarkTheme = computed(() => theme.global.current.value.dark);

const props = defineProps({
  ticketId: {
    type: String,
    required: true,
  },
  status: {
    type: String,
    required: true,
  },
  prependIcon: {
    type: Boolean,
    default: true,
  },
});

const emit = defineEmits(['status-updated']);

const current = computed(() => ticketStatus(props.status));

const updateStatus = async (newStatus) => {
  try {
    await updateTicketStatus(props.ticketId, newStatus);

    emit('status-updated', newStatus);
  } catch (error) {
    snackbarStore.showError('Erreur lors de la mise à jour du statut : ' + error.message);
  }
};
</script>
