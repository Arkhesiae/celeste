<template>
  <v-card elevation="0" color="surfaceContainer" class="pa-6 d-flex flex-column ga-4">
    <div class="d-flex flex-column">
      <span class="text-title-small text-primary">Coûts fixes</span>
      <span class="text-title-medium font-weight-bold">{{ formatEuro(totalFixedCosts) }} au départ</span>
    </div>

    <ul class="d-flex flex-column ga-4 pa-0" role="list">
      <li v-for="cost in fixedCosts" :key="cost.nom" class="d-flex align-center ga-3">
        <v-avatar color="primaryContainer" rounded="lg" size="40">
          <v-icon :icon="cost.icon" size="20" aria-hidden="true" />
        </v-avatar>
        <div class="d-flex flex-column flex-grow-1 min-width-0">
          <span class="text-body-medium font-weight-bold">{{ cost.nom }}</span>
          <span class="text-body-small text-medium-emphasis">{{ cost.description }}</span>
        </div>
        <span class="text-body-medium font-weight-bold text-no-wrap">{{ formatEuro(cost.cout) }}</span>
      </li>
    </ul>
  </v-card>
</template>

<script setup>
import { useFunding } from '@/composables/useFunding';
import { formatEuro } from '@/utils/funding';

const { fixedCosts, totalFixedCosts } = useFunding();
</script>
