<template>
  <!-- Les dépenses, toutes campagnes confondues : le filtre de période vaut pour tout ce qui est en dessous -->
  <section class="expenses" :aria-labelledby="titleId">
    <div class="d-flex flex-column mb-4">
      <h2 :id="titleId" class="text-title-large font-weight-medium ma-0">Les dépenses</h2>
      <span v-if="lastDay" class="text-body-small text-medium-emphasis">
        Dernière dépense saisie le {{ formatDayLong(lastDay) }}
      </span>
    </div>

    <FilterChipGroup v-model="scope" :filters="SCOPES" />

    <div class="d-flex align-center justify-space-between flex-wrap ga-2 my-4">
      <div v-if="scope !== 'all'" class="d-flex align-center ga-1">
        <v-btn
          icon="mdi-chevron-left"
          variant="text"
          size="small"
          aria-label="Période précédente"
          :disabled="!previous"
          @click="period = previous"
        />
        <CompactMenu v-model="period" :items="periodItems" label="Période">
          <template #activator="{ props: activatorProps }">
            <v-btn v-bind="activatorProps" variant="tonal" color="primary" append-icon="mdi-menu-down">
              {{ labelOf(period) }}
            </v-btn>
          </template>
        </CompactMenu>
        <v-btn
          icon="mdi-chevron-right"
          variant="text"
          size="small"
          aria-label="Période suivante"
          :disabled="!next"
          @click="period = next"
        />
      </div>
      <p class="text-body-medium ma-0" aria-live="polite">
        <span class="text-title-large font-weight-bold">{{ formatEuro(sumAmounts(filtered)) }}</span>
        · {{ filtered.length }} dépense{{ filtered.length > 1 ? 's' : '' }}
      </p>
    </div>

    <div class="expenses__grid">
      <ExpensesChartCard :months="chartMonths" :selected="selectedMonth" :title="chartTitle" @select="showMonth" />
      <CategoryCard :expenses="filtered" />
      <ExpensesHistoryTable class="expenses__wide" :expenses="filtered" />
    </div>
  </section>
</template>

<script setup>
import { formatDayLong, formatDayWith } from '@/utils/formatDay';
import { expensesOfPeriod, formatEuro, monthKey, monthlyTotals, monthsBetween, sumAmounts } from '@/utils/funding';

const props = defineProps({
  // De la plus récente à la plus ancienne
  expenses: { type: Array, required: true },
});

const SCOPES = [
  { value: 'all', label: 'Tout' },
  { value: 'year', label: 'Par année' },
  { value: 'month', label: 'Par mois' },
];

const titleId = useId();
const lastDay = computed(() => props.expenses[0]?.date ?? null);

// Tous les mois, de la première à la dernière dépense (les mois sans dépense comptent aussi)
const allMonths = computed(() =>
  lastDay.value ? monthsBetween(monthKey(props.expenses.at(-1).date), monthKey(lastDay.value)) : [],
);
const allYears = computed(() => [...new Set(allMonths.value.map((month) => month.slice(0, 4)))]);

const scope = ref('all');
// La période choisie de chaque portée, gardée quand on change de portée ; au départ la plus récente
const year = ref(null);
const month = ref(null);

const periods = computed(() => (scope.value === 'year' ? allYears.value : allMonths.value));
const period = computed({
  get: () => (scope.value === 'year' ? year.value : month.value) ?? periods.value.at(-1) ?? '',
  set: (value) => {
    if (scope.value === 'year') year.value = value;
    else month.value = value;
  },
});
// Les voisines par comparaison : le graphique permet de choisir un mois hors de la liste (sans dépense, après la dernière)
const previous = computed(() => periods.value.findLast((value) => value < period.value) ?? null);
const next = computed(() => periods.value.find((value) => value > period.value) ?? null);

const labelOf = (value) =>
  value.length > 4 ? formatDayWith(`${value}-01`, { month: 'long', year: 'numeric' }) : value;
const periodItems = computed(() => periods.value.toReversed().map((value) => ({ value, title: labelOf(value) })));

const filtered = computed(() => expensesOfPeriod(props.expenses, scope.value, period.value));

// Le graphique montre l'année choisie (ou tout) ; avec un mois choisi, son année, ce mois mis en avant
const selectedMonth = computed(() => (scope.value === 'month' ? period.value : null));
const chartYear = computed(() => (scope.value === 'all' ? null : period.value.slice(0, 4)));
const chartMonths = computed(() => {
  const months = chartYear.value ? monthsBetween(`${chartYear.value}-01`, `${chartYear.value}-12`) : allMonths.value;
  return monthlyTotals(props.expenses, months);
});
const chartTitle = computed(() => (chartYear.value ? `L’année ${chartYear.value}` : 'Depuis le début'));

const showMonth = (value) => {
  scope.value = 'month';
  month.value = value;
};
</script>

<style scoped>
/* La grille se règle sur sa propre largeur */
.expenses {
  container-type: inline-size;
}

.expenses__grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 12px;
}

@container (min-width: 800px) {
  .expenses__grid {
    grid-template-columns: minmax(0, 3fr) minmax(0, 2fr);
  }

  .expenses__wide {
    grid-column: 1 / -1;
  }
}
</style>
