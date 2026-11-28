<template>
  <v-card elevation="0" class="success-card pa-6 d-flex flex-column justify-space-between align-center ga-3">
    <ArtRadarRings tone="primary" :opacity="0.25" :decreasing="20" :origin="{ x: '0%', y: '100%' }" />

    <span class="text-body-small text-uppercase opacity-80 align-self-start">Demandes qui trouvent preneur</span>

    <v-progress-circular
      :model-value="totals.successRate ?? 0"
      :size="116"
      :width="12"
      rounded
      color="onTertiary"
      :aria-label="rateLabel"
    >
      <span class="text-headline-medium font-weight-black">{{
        totals.successRate === null ? '–' : `${totals.successRate} %`
      }}</span>
    </v-progress-circular>

    <div class="d-flex flex-column align-center text-body-small text-center">
      <span v-if="past"
        >{{ filled }} pourvue{{ filled > 1 ? 's' : '' }} sur {{ past }} passée{{ past > 1 ? 's' : '' }}</span
      >
      <span v-else>Aucune demande passée pour l'instant</span>
      <span class="opacity-80">{{ upcoming }}</span>
    </div>
  </v-card>
</template>

<script setup>
const props = defineProps({
  totals: { type: Object, required: true },
});

const filled = computed(() => props.totals.replacements + props.totals.swaps);
const past = computed(() => filled.value + props.totals.unfilled);

const rateLabel = computed(() =>
  props.totals.successRate === null
    ? 'Taux de réussite indisponible'
    : `Taux de réussite : ${props.totals.successRate} %`,
);

const upcoming = computed(() => {
  const count = props.totals.upcomingOpen;
  return count
    ? `${count} à venir cherche${count > 1 ? 'nt' : ''} encore preneur`
    : 'Aucune demande à venir en attente';
});
</script>

<style scoped>
.success-card {
  isolation: isolate;
  background: rgb(var(--v-theme-tertiary));
  color: rgb(var(--v-theme-onTertiary));
}
</style>
