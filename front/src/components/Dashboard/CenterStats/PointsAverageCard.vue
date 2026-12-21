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
      <span class="text-title-small opacity-70">Points du centre</span>
      <div class="d-flex align-baseline ga-2">
        <span class="text-display-small font-weight-black">{{ format(points.average) }}</span>
        <span class="text-body-medium">en moyenne</span>
      </div>
    </div>

    <PointsDistributionChart :distribution="points.distribution" :average="points.average" :mine="mine" />

    <div class="d-flex flex-wrap ga-4 text-body-small">
      <span class="d-flex align-center ga-2">
        <span class="dot dot--primary" aria-hidden="true" /> Moyenne : {{ format(points.average) }}
      </span>
      <span v-if="mine !== null" class="d-flex align-center ga-2">
        <span class="dot dot--secondary" aria-hidden="true" /> Vous : {{ format(mine) }}
      </span>
    </div>
  </v-card>
</template>

<script setup>
defineProps({
  // { average, min, max, distribution } sur les membres actifs du centre
  points: { type: Object, required: true },
  // Solde de l'utilisateur, null s'il n'est pas membre
  mine: { type: Number, default: null },
});

const format = (value) => value.toLocaleString('fr-FR');
</script>

<style scoped>
.points-card {
  background: rgba(var(--v-theme-primary), 0.14);
}
</style>
