<template>
  <!-- Une vraie liste : les lecteurs d'écran annoncent le nombre d'avertissements. `role` : Safari le perd sans puces -->
  <ul class="warning-list d-flex flex-column ga-2" role="list" aria-label="Avertissements">
    <li v-for="warning in warnings" :key="warning.code" class="warning-item d-flex align-center ga-3 pa-3 rounded-lg">
      <!-- Icône décorative : le texte dit tout -->
      <v-icon
        :icon="acceptanceWarningIcon(warning.code)"
        color="warning"
        size="22"
        class="flex-shrink-0"
        aria-hidden="true"
      />
      <span class="text-body-medium min-width-0">{{ warning.message }}</span>
    </li>
  </ul>
</template>

<script setup>
import { acceptanceWarningIcon } from '@/utils/acceptanceWarnings.js';

defineProps({
  /** `[{ code, message }]` renvoyés par le serveur */
  warnings: { type: Array, required: true },
});
</script>

<style scoped>
.warning-list {
  list-style: none;
  padding: 0;
}

.warning-item {
  background: color-mix(in srgb, rgb(var(--v-theme-warning)) 12%, transparent);
}
</style>
