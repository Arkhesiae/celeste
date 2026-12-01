<template>
  <!-- Ce qui va être publié, tel que le serveur le recevra : dernière étape du formulaire de demande. Affichage seulement. -->
  <section class="d-flex flex-column ga-3" aria-label="Récapitulatif de la demande">
    <div class="demand-summary__card demand-summary__card--main pa-4">
      <ArtRadarRings tone="primary" :opacity="0.25" :decreasing="20" :origin="{ x: '100%', y: '0%' }" />
      <div class="d-flex align-center ga-2 mb-3">
        <v-icon :icon="summary.typeIcon" size="18" aria-hidden="true" />
        <span class="text-label-large font-weight-bold">{{ summary.typeLabel }}</span>
      </div>
      <div class="d-flex align-center ga-4">
        <span class="text-display-medium font-weight-bold">{{ summary.shiftName }}</span>
        <div class="d-flex flex-column min-width-0">
          <span class="text-body-medium font-weight-bold">{{ summary.dateLabel }}</span>
          <span v-if="summary.hours" class="text-body-small">{{ summary.hours }}</span>
          <span v-if="summary.teamName" class="text-body-small opacity-70">Équipe {{ summary.teamName }}</span>
        </div>
      </div>
      <div v-if="summary.hasVariations" class="text-body-small mt-3">
        {{ summary.variationName ? `Variante ${summary.variationName}` : 'Aucune variante précisée' }}
      </div>
    </div>

    <!-- Les points du remplacement ; une permutation seule n'en propose pas -->
    <div v-if="summary.replacementPoints !== null" class="demand-summary__card d-flex align-center ga-3 pa-4">
      <v-icon icon="mdi-account-arrow-left-outline" aria-hidden="true" />
      <span class="text-body-medium font-weight-bold flex-grow-1">Remplacement</span>
      <span class="text-title-large font-weight-black">{{ summary.replacementPoints }}</span>
      <span class="text-body-small opacity-70">pts</span>
    </div>

    <div v-if="summary.switches.length" class="demand-summary__card pa-4">
      <h3 class="text-body-medium font-weight-bold mt-0 mb-3">Permutations acceptées</h3>
      <ul class="demand-summary__switches d-flex flex-column ga-3">
        <li v-for="option in summary.switches" :key="option.id" class="d-flex align-center ga-3">
          <ShapeBadge shape="hexagon" tone="primary" size="40px">{{ option.name }}</ShapeBadge>
          <div class="d-flex flex-column flex-grow-1 min-width-0">
            <span class="text-body-small">{{ option.hours }}</span>
            <span class="text-body-small d-flex align-center ga-1" :class="{ 'text-error': !option.compatible }">
              <v-icon :icon="option.statusIcon" size="12" aria-hidden="true" />{{ option.statusLabel }}
            </span>
          </div>
          <span class="text-title-medium font-weight-black">{{ option.points }}</span>
          <span class="text-body-small opacity-70">pts</span>
        </li>
      </ul>
    </div>

    <div class="demand-summary__card pa-4">
      <h3 class="text-body-medium font-weight-bold mt-0 mb-1">Commentaire</h3>
      <p v-if="summary.comment" class="demand-summary__comment text-body-small ma-0">{{ summary.comment }}</p>
      <p v-else class="text-body-small opacity-60 ma-0">Aucun commentaire</p>
    </div>
  </section>
</template>

<script setup>
defineProps({
  // Voir `summary` dans `DemandForm.vue`
  summary: { type: Object, required: true },
});
</script>

<style scoped>
.demand-summary__card {
  border-radius: 20px;
  background: rgb(var(--v-theme-surfaceContainerHigh));
}

.demand-summary__card--main {
  position: relative;
  overflow: hidden;
  isolation: isolate;
  background: rgba(var(--v-theme-primary), 0.14);
}

.demand-summary__switches {
  list-style: none;
  padding: 0;
}

.demand-summary__comment {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
</style>
