<template>
  <v-card elevation="0" color="surfaceContainer" class="pa-6 d-flex flex-column ga-4">
    <div class="d-flex flex-column">
      <span class="text-title-small text-primary">Coûts récurrents</span>
      <span class="text-title-medium font-weight-bold">{{ formatEuro(totalAnnualCosts) }} par an</span>
    </div>

    <ul class="d-flex flex-column ga-4 pa-0" role="list">
      <li v-for="cost in costs" :key="cost.nom" class="d-flex align-center ga-3">
        <v-avatar color="primaryContainer" rounded="lg" size="40">
          <v-icon :icon="cost.icon" size="20" aria-hidden="true" />
        </v-avatar>
        <div class="d-flex flex-column flex-grow-1 min-width-0 ga-1">
          <span class="text-body-medium font-weight-bold">{{ cost.nom }}</span>
          <span class="text-body-small text-medium-emphasis">{{ cost.description }}</span>
          <!-- Part du total annuel -->
          <v-progress-linear :model-value="cost.share" color="primary" height="4" rounded aria-hidden="true" />
        </div>
        <div class="d-flex flex-column align-end text-no-wrap">
          <span class="text-body-medium font-weight-bold">{{ formatEuro(cost.cout) }}</span>
          <span class="text-body-small text-medium-emphasis">{{ PERIODS[cost.periodicite] }}</span>
        </div>
      </li>
    </ul>
  </v-card>
</template>

<script setup>
import { useFunding } from '@/composables/useFunding';
import { formatEuro, yearlyCost } from '@/utils/funding';

const PERIODS = { mois: 'par mois', semestriel: 'par semestre', annuel: 'par an' };

const { recurringCosts, totalAnnualCosts } = useFunding();

// Du poste le plus lourd sur l'année au plus léger
const costs = [...recurringCosts]
  .sort((a, b) => yearlyCost(b) - yearlyCost(a))
  .map((cost) => ({ ...cost, share: (yearlyCost(cost) / totalAnnualCosts) * 100 }));
</script>
