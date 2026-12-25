<template>
  <!-- Proportion des membres par solde : une colonne par tranche (les vrais chiffres) et la même répartition lissée en cloche -->
  <div class="d-flex flex-column ga-2">
    <div class="plot" role="img" :aria-label="summary">
      <span
        v-for="bin in chart.bins"
        :key="bin.start"
        class="plot__bin"
        :style="{ left: position(bin.from), width: `${((bin.to - bin.from) / (chart.to - chart.from)) * 100}%` }"
      >
        <span class="plot__bar" :style="{ height: `${(bin.share / chart.top) * 100}%` }" />
      </span>

      <svg class="plot__curve" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <path :d="path" vector-effect="non-scaling-stroke" />
      </svg>

      <span class="dot dot--primary plot__marker" :style="{ left: position(average) }" aria-hidden="true" />
      <span
        v-if="mine !== null"
        class="dot dot--secondary plot__marker plot__marker--mine"
        :style="{ left: position(mine) }"
        aria-hidden="true"
      />
    </div>

    <div class="d-flex justify-space-between text-label-small opacity-70 mt-1">
      <span>min {{ format(distribution[0].value) }}</span>
      <span>max {{ format(distribution.at(-1).value) }}</span>
    </div>
  </div>
</template>

<script setup>
import { pointsDistribution } from '@/utils/pointsDistribution';

const props = defineProps({
  // [{ value, count }] trié par solde
  distribution: { type: Array, required: true },
  average: { type: Number, required: true },
  // Solde de l'utilisateur, null s'il n'est pas membre
  mine: { type: Number, default: null },
});

const chart = computed(() => pointsDistribution(props.distribution));

const format = (value) => value.toLocaleString('fr-FR');

const summary = computed(
  () =>
    `Répartition des soldes du centre, de ${format(props.distribution[0].value)} à ${format(props.distribution.at(-1).value)} points, moyenne ${format(props.average)}.`,
);

const ratio = (value) => (value - chart.value.from) / (chart.value.to - chart.value.from);
const position = (value) => `${ratio(value) * 100}%`;

const path = computed(() =>
  chart.value.curve
    .map(
      ([x, share], index) =>
        `${index ? 'L' : 'M'}${(ratio(x) * 100).toFixed(2)} ${(100 - (share / chart.value.top) * 100).toFixed(2)}`,
    )
    .join(' '),
);
</script>

<style scoped>
.plot {
  position: relative;
  height: 96px;
  margin: 0 8px;
  border-bottom: 2px solid rgba(var(--v-theme-primary), 0.5);
}

.plot__bin {
  position: absolute;
  top: 0;
  bottom: 0;
  display: flex;
  align-items: flex-end;
  padding: 0 0.5px;
}

.plot__bar {
  width: 100%;
  border-radius: 2px 2px 0 0;
  background: rgba(var(--v-theme-primary), 0.3);
}

.plot__curve {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  overflow: visible;
  pointer-events: none;
}

.plot__curve path {
  fill: none;
  stroke: rgba(var(--v-theme-primary), 0.45);
  stroke-width: 1.5px;
  stroke-linejoin: round;
}

.plot__marker {
  --dot-size: 14px;
  --dot-ring: 2px;
  --dot-ring-color: rgb(var(--v-theme-onSurface));
  position: absolute;
  top: calc(100% + 1px);
  transform: translate(-50%, -50%);
}

.plot__marker--mine {
  --dot-size: 10px;
}
</style>
