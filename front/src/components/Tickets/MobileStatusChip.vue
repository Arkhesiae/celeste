<template>
  <div class="d-flex align-center ga-1">
    <v-icon size="small"> mdi-chevron-down </v-icon>
    <span :class="`text-${current.color}`" class="text-title-small font-weight-medium">{{ current.label }}</span>
  </div>
</template>

<script setup>
import { ticketStatus } from '@/utils/ticketLabels';

const props = defineProps({
  status: {
    type: String,
    required: true,
  },
});

const current = computed(() => ticketStatus(props.status));
</script>
