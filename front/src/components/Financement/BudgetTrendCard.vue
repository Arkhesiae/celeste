<template>
  <v-card elevation="0" color="surfaceContainer" class="pa-6 d-flex flex-column ga-4">
    <div class="d-flex flex-column">
      <span class="text-title-small text-primary">Évolution</span>
      <span class="text-title-medium font-weight-bold">Budget restant mois par mois</span>
    </div>

    <div class="trend flex-grow-1" role="img" :aria-label="summary">
      <!-- Étiré à la taille de la zone ; les traits gardent leur épaisseur -->
      <svg class="trend__svg" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <polygon class="trend__area" :points="`0,${zero} ${line} 100,${zero}`" />
        <line class="trend__zero" x1="0" x2="100" :y1="zero" :y2="zero" />
        <polyline class="trend__line" :points="line" />
      </svg>
      <!-- Une bande par mois : au survol, le mois et ce qu'il restait à sa fin -->
      <div class="trend__months">
        <span v-for="point in points" :key="point.month" class="trend__month" :title="point.description" />
      </div>
      <span class="dot dot--primary trend__end" :style="{ top: `${points.at(-1).y}%` }" aria-hidden="true" />
    </div>

    <div class="d-flex justify-space-between ga-4 text-body-small">
      <div v-for="end in ends" :key="end.month" class="d-flex flex-column" :class="end.align">
        <span class="font-weight-bold">{{ formatEuro(end.balance) }}</span>
        <span class="text-medium-emphasis">{{ end.label }}</span>
      </div>
    </div>
  </v-card>
</template>

<script setup>
import { formatDayWith } from '@/utils/formatDay';
import { formatEuro } from '@/utils/funding';

const props = defineProps({
  // [{ month: 'AAAA-MM', balance }], du plus ancien au plus récent, au moins un
  balances: { type: Array, required: true },
});

const monthLabel = (month) => formatDayWith(`${month}-01`, { month: 'long', year: 'numeric' });

// L'échelle contient toujours zéro ; 4 % de marge en haut et en bas
const top = computed(() => Math.max(0, ...props.balances.map((point) => point.balance)));
const bottom = computed(() => Math.min(0, ...props.balances.map((point) => point.balance)));
const heightOf = (value) => 4 + ((top.value - value) / (top.value - bottom.value || 1)) * 92;

const zero = computed(() => heightOf(0));
const points = computed(() =>
  props.balances.map(({ month, balance }, index) => ({
    month,
    // Le milieu de la bande du mois
    x: ((index + 0.5) / props.balances.length) * 100,
    y: heightOf(balance),
    description: `${monthLabel(month)} : ${formatEuro(balance)}`,
  })),
);
// Prolongée jusqu'aux deux bords
const line = computed(() => {
  const middle = points.value.map((point) => `${point.x},${point.y}`);
  return [`0,${points.value[0].y}`, ...middle, `100,${points.value.at(-1).y}`].join(' ');
});

const ends = computed(() => {
  const first = props.balances[0];
  const last = props.balances.at(-1);
  return [
    { ...first, label: monthLabel(first.month), align: 'align-start' },
    { ...last, label: monthLabel(last.month), align: 'align-end' },
  ];
});

const summary = computed(
  () => `Budget restant : ${points.value[0].description}, puis ${points.value.at(-1).description}`,
);
</script>

<style scoped>
.trend {
  position: relative;
  min-height: 96px;
}

.trend__svg,
.trend__months {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}

.trend__line,
.trend__zero {
  fill: none;
  vector-effect: non-scaling-stroke;
}

.trend__line {
  stroke: rgb(var(--v-theme-primary));
  stroke-width: 2;
  stroke-linejoin: round;
}

.trend__zero {
  stroke: rgb(var(--v-theme-outlineVariant));
  stroke-width: 1;
}

.trend__area {
  fill: rgba(var(--v-theme-primary), 0.12);
}

.trend__months {
  display: flex;
}

.trend__month {
  flex: 1;
}

@media (hover: hover) {
  .trend__month:hover {
    background: rgba(var(--v-theme-onSurface), 0.05);
  }
}

.trend__end {
  position: absolute;
  right: -4px;
  transform: translateY(-50%);
}
</style>
