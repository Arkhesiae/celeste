<template>
  <ImpactDialog
    v-model="modelValue"
    title="Changer le centre du compte"
    confirm-label="Changer de centre"
    alert-icon="mdi-airport"
    :loading="loading"
    @confirm="emit('confirm')"
  >
    <template #alert>
      <template v-if="impact">
        <p class="text-body-large font-weight-medium">{{ impact.user.name }} ({{ impact.user.email }})</p>
        <p class="text-body-medium">
          Le compte quitte son centre : plus d'équipe à partir du {{ formatDay(impact.from) }}. Ses points ne changent pas.
        </p>
      </template>
    </template>

    <template v-if="impact">
      <v-alert v-if="impact.losesAdminRole" type="warning" icon="mdi-shield-alert-outline" rounded="xl">
        Ce compte ne sera plus administrateur local.
        <template v-if="impact.isLastCenterAdmin"> Son centre actuel n'aura plus d'administrateur.</template>
      </v-alert>

      <ImpactPreview :demands="impact.demands" :transfers="impact.pendingTransfers" :entries="impact.entries" />
    </template>
  </ImpactDialog>
</template>

<script setup>
import ImpactDialog from '@/components/Impact/ImpactDialog.vue';
import ImpactPreview from '@/components/Impact/ImpactPreview.vue';
import { formatDay } from '@/utils/dayFields.js';

defineProps({
  /** Réponse 409 de POST /user/:id/assign-center */
  impact: { type: Object, default: null },
  loading: { type: Boolean, default: false },
});

const modelValue = defineModel({ type: Boolean, required: true });
const emit = defineEmits(['confirm']);
</script>
