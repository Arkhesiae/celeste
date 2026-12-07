<template>
  <v-card elevation="0" color="surfaceContainer" class="pa-6 d-flex flex-column ga-4">
    <div class="d-flex flex-column">
      <span class="text-body-small text-uppercase text-disabled">Points échangés</span>
      <span class="text-title-medium font-weight-bold">{{ title }}</span>
    </div>

    <!-- Deux barres à la même échelle ; les valeurs sont écrites, la couleur ne porte rien seule -->
    <ul class="flow" role="list">
      <li v-for="row in rows" :key="row.key" class="flow__row">
        <div class="d-flex justify-space-between text-body-small">
          <span class="d-flex align-center ga-2"
            ><span class="dot" :class="row.dot" aria-hidden="true" />{{ row.label }}</span
          >
          <span class="font-weight-bold">{{ row.value.toLocaleString('fr-FR') }}</span>
        </div>
        <div class="flow__track" aria-hidden="true">
          <div class="flow__bar" :class="row.bar" :style="{ width: `${row.width}%` }" />
        </div>
      </li>
    </ul>

    <span class="text-label-small text-disabled">Depuis votre arrivée, transferts effectués.</span>
  </v-card>
</template>

<script setup>
const props = defineProps({
  // { earned, spent } : transferts terminés reçus et versés
  points: { type: Object, required: true },
});

const highest = computed(() => Math.max(1, props.points.earned, props.points.spent));

const rows = computed(() =>
  [
    { key: 'earned', label: 'Reçus', dot: 'dot--primary', bar: 'flow__bar--primary', value: props.points.earned },
    { key: 'spent', label: 'Versés', dot: 'dot--secondary', bar: 'flow__bar--secondary', value: props.points.spent },
  ].map((row) => ({ ...row, width: (row.value / highest.value) * 100 })),
);

const title = computed(() => {
  const { earned, spent } = props.points;
  if (!earned && !spent) return 'Aucun transfert pour l’instant';
  const net = earned - spent;
  return net === 0 ? 'Autant reçu que versé' : `${net > 0 ? '+' : '−'}${Math.abs(net)} points au total`;
});
</script>

<style scoped>
.flow {
  display: flex;
  flex-direction: column;
  gap: 12px;
  list-style: none;
  padding: 0;
}

.flow__track {
  height: 10px;
  margin-top: 6px;
  border-radius: 5px;
  background: rgba(var(--v-theme-onSurface), 0.08);
}

.flow__bar {
  height: 100%;
  min-width: 4px;
  border-radius: 5px;
}

.flow__bar--primary {
  background: rgb(var(--v-theme-primary));
}

.flow__bar--secondary {
  background: rgb(var(--v-theme-secondary));
}
</style>
