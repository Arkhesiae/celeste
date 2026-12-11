<template>
  <v-card elevation="0" color="surfaceContainer" class="pa-6 d-flex flex-column ga-4">
    <div class="d-flex flex-column">
      <span class="text-title-small text-primary">Répartition</span>
      <span class="text-title-medium font-weight-bold">{{ title }}</span>
    </div>

    <ul v-if="rows.length" class="d-flex flex-column ga-4 pa-0" role="list">
      <li v-for="row in rows" :key="row.key" class="d-flex flex-column ga-1">
        <div class="d-flex align-center ga-2 text-body-small">
          <v-icon :icon="row.icon" size="16" color="primary" aria-hidden="true" />
          <span class="flex-grow-1 min-width-0 text-truncate">{{ row.label }}</span>
          <span class="font-weight-bold">{{ formatEuro(row.total) }}</span>
          <span class="share text-medium-emphasis">{{ row.share }} %</span>
        </div>
        <v-progress-linear :model-value="row.share" color="primary" height="8" rounded aria-hidden="true" />
      </li>
    </ul>
    <span v-else class="text-body-small text-medium-emphasis">Aucune dépense sur cette période.</span>
  </v-card>
</template>

<script setup>
import { EXPENSE_CATEGORIES } from '@/data/funding';
import { categoryTotals, formatEuro } from '@/utils/funding';

const props = defineProps({
  expenses: { type: Array, required: true },
});

const rows = computed(() => categoryTotals(props.expenses).map((row) => ({ ...row, ...EXPENSE_CATEGORIES[row.key] })));

const title = computed(() => (rows.value.length ? `${rows.value[0].label} en tête` : 'Rien à répartir'));
</script>

<style scoped>
.share {
  min-width: 3.5em;
  text-align: end;
}
</style>
