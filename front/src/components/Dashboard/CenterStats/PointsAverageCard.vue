<template>
  <v-card elevation="0" class="points-card pa-6 d-flex flex-column justify-space-between ga-4">
    <ArtTarget
      shape="diamond"
      tone="primary"
      outlined
      class="art art--corner art--target"
      style="top: 16px; right: 16px; width: 48px"
    />

    <div class="d-flex flex-column">
      <span class="text-body-small text-uppercase opacity-70">Points</span>
      <div class="d-flex align-baseline ga-2">
        <span class="text-display-small font-weight-black">{{ format(points.average) }}</span>
        <span class="text-body-medium">en moyenne</span>
      </div>
    </div>

    <!-- Du solde le plus bas au plus haut du centre : la moyenne et le vôtre. Les valeurs sont écrites dessous. -->
    <div aria-hidden="true">
      <div class="range">
        <span class="dot dot--primary range__marker" :style="{ left: position(points.average) }" />
        <span
          v-if="mine !== null"
          class="dot dot--secondary range__marker range__marker--mine"
          :style="{ left: position(mine) }"
        />
      </div>
      <div class="d-flex justify-space-between text-label-small opacity-70 mt-3">
        <span>min {{ format(points.min) }}</span>
        <span>max {{ format(points.max) }}</span>
      </div>
    </div>

    <div class="d-flex flex-wrap ga-4 text-body-small">
      <span class="d-flex align-center ga-2">
        <span class="dot dot--primary" aria-hidden="true" /> Moyenne : {{ format(points.average) }}
      </span>
      <span v-if="mine !== null" class="d-flex align-center ga-2">
        <span class="dot dot--secondary" aria-hidden="true" /> Vous : {{ format(mine) }}
      </span>
      <span class="d-sr-only">Soldes du centre de {{ format(points.min) }} à {{ format(points.max) }} points.</span>
    </div>
  </v-card>
</template>

<script setup>
const props = defineProps({
  // { average, min, max } sur les membres actifs du centre
  points: { type: Object, required: true },
  // Solde de l'utilisateur, null s'il n'est pas membre
  mine: { type: Number, default: null },
});

const format = (value) => value.toLocaleString('fr-FR');

// Place d'un solde sur la barre ; tous les soldes égaux : au milieu
const position = (value) => {
  const { min, max } = props.points;
  const ratio = max === min ? 0.5 : (value - min) / (max - min);
  return `${Math.min(Math.max(ratio, 0), 1) * 100}%`;
};
</script>

<style scoped>
.points-card {
  background: rgba(var(--v-theme-primary), 0.14);
}

.range {
  position: relative;
  height: 6px;
  margin: 0 8px;
  border-radius: 3px;
  background: rgba(var(--v-theme-primary), 0.3);
}

.range__marker {
  --dot-size: 16px;
  --dot-ring: 2px;
  --dot-ring-color: rgb(var(--v-theme-onSurface));
  position: absolute;
  top: 50%;
  transform: translate(-50%, -50%);
}

.range__marker--mine {
  --dot-size: 12px;
}
</style>
