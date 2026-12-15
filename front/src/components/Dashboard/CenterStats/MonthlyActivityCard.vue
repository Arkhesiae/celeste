<template>
  <v-card elevation="0" color="surfaceContainer" class="pa-6">
    <div class="d-flex flex-column mb-3">
      <span class="text-title-small text-primary">Activité</span>
      <span class="text-title-medium font-weight-bold">Vacations reprises sur 6 mois</span>
    </div>

    <!-- Deux séries : la légende, avec le total de chacune, et le total écrit sur chaque barre disent sans la couleur ce qu'elle montre -->
    <div class="d-flex flex-wrap ga-4 mb-4 text-body-small text-medium-emphasis">
      <span v-for="series in SERIES" :key="series.key" class="d-flex align-center ga-2">
        <span class="dot" :class="series.dot" aria-hidden="true" />
        {{ series.label }} : {{ totalOf(series.key) }}
      </span>
    </div>

    <ul class="bars" role="list">
      <li v-for="bar in bars" :key="bar.month" class="bars__item" tabindex="0" :aria-label="bar.description">
        <span class="text-label-medium font-weight-bold" aria-hidden="true">{{ bar.total }}</span>
        <div class="bars__track" aria-hidden="true">
          <div class="bars__stack" :style="{ height: `${(bar.total / highest) * 100}%` }">
            <template v-for="series in SERIES" :key="series.key">
              <div
                v-if="bar[series.key]"
                class="bars__segment"
                :class="series.bar"
                :style="{ flexGrow: bar[series.key] }"
              />
            </template>
          </div>
        </div>
        <span class="text-label-small text-capitalize text-medium-emphasis" aria-hidden="true">{{ bar.label }}</span>
        <v-tooltip activator="parent" location="top" :text="bar.description" />
      </li>
    </ul>
    <span class="text-label-small text-disabled">Mois en cours : jusqu'à hier.</span>
  </v-card>
</template>

<script setup>
import { Temporal } from 'temporal-polyfill';

const props = defineProps({
  // [{ month: 'YYYY-MM', replacements, swaps }], du plus ancien au mois en cours
  months: { type: Array, required: true },
});

// Dans l'ordre de l'empilement, de bas en haut ; mêmes teintes dans la légende
const SERIES = [
  { key: 'replacements', label: 'Remplacements', dot: 'dot--primary', bar: 'bars__segment--primary' },
  { key: 'swaps', label: 'Permutations', dot: 'dot--secondary', bar: 'bars__segment--secondary' },
];

const totalOf = (key) => props.months.reduce((sum, month) => sum + month[key], 0);

const bars = computed(() =>
  props.months.map((month) => {
    const date = Temporal.PlainDate.from(`${month.month}-01`);
    const long = date.toLocaleString('fr-FR', { month: 'long', year: 'numeric' });
    return {
      ...month,
      total: month.replacements + month.swaps,
      label: date.toLocaleString('fr-FR', { month: 'short' }),
      description: `${long} : ${month.replacements} remplacement(s), ${month.swaps} permutation(s)`,
    };
  }),
);

// Au moins 1 : un semestre vide ne divise pas par zéro
const highest = computed(() => Math.max(1, ...bars.value.map((bar) => bar.total)));
</script>

<style scoped>
.bars {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: 8px;
  list-style: none;
  padding: 0;
}

.bars__item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  border-radius: 12px;
  padding: 4px 0;
}

@media (hover: hover) {
  .bars__item:hover {
    background: rgba(var(--v-theme-onSurface), 0.05);
  }
}

.bars__item:focus-visible {
  outline: 2px solid rgb(var(--v-theme-primary));
}

/* La ligne de base, commune à toutes les barres */
.bars__track {
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  align-items: center;
  align-self: stretch;
  height: 120px;
  border-bottom: 1px solid rgb(var(--v-theme-outlineVariant));
}

/* Empilées de bas en haut, séparées par 2 px de fond ; seul le haut de la barre est arrondi */
.bars__stack {
  display: flex;
  flex-direction: column-reverse;
  gap: 2px;
  width: min(24px, 70%);
  overflow: hidden;
  border-radius: 4px 4px 0 0;
}

.bars__segment {
  flex-basis: 0;
}

.bars__segment--primary {
  background: rgb(var(--v-theme-primary));
}

.bars__segment--secondary {
  background: rgb(var(--v-theme-secondary));
}
</style>
