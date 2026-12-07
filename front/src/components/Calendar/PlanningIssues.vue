<template>
  <!-- Anomalies du planning sur le mois affiché : une tuile par type ; la choisir met ses jours en évidence dans le calendrier -->
  <section v-if="ready" :aria-labelledby="titleId">
    <h2 :id="titleId" class="text-title-medium font-weight-bold mt-0 mb-2">Points d’attention du mois</h2>

    <div v-if="!types.length" class="d-flex align-center ga-2 text-body-medium text-medium-emphasis">
      <v-icon icon="mdi-check-circle-outline" size="20" aria-hidden="true" />
      Aucune anomalie dans le planning ce mois-ci.
    </div>

    <template v-else>
      <ul class="issue-grid ga-2 pa-0 ma-0">
        <li v-for="type in types" :key="type.code" class="d-flex min-width-0">
          <button
            type="button"
            class="tile issue-tile w-100 pa-3"
            :aria-pressed="type.code === selected?.code"
            :aria-label="`${type.label} : ${occurrences(type.count)}`"
            @click="emit('toggle', type.code)"
          >
            <span class="d-flex align-center justify-space-between w-100">
              <v-icon :icon="type.icon" size="22" aria-hidden="true" />
              <span class="text-title-large font-weight-bold">{{ type.count }}</span>
            </span>
            <span class="text-label-medium text-left mt-1">{{ type.label }}</span>
          </button>
        </li>
      </ul>
      <p class="text-body-small text-medium-emphasis mt-2 mb-0" aria-live="polite">
        {{ selected ? selected.highlighted : 'Touchez une anomalie pour voir les jours concernés.' }}
      </p>
    </template>
  </section>
</template>

<script setup>
defineProps({
  /** Le serveur a répondu */
  ready: { type: Boolean, default: false },
  /** Les types présents dans le mois (`utils/planningIssues.js` issuesOfMonth) */
  types: { type: Array, default: () => [] },
  /** Celui qui est choisi, ou `null` */
  selected: { type: Object, default: null },
});

const emit = defineEmits(['toggle']);
const titleId = useId();
const occurrences = (count) => `${count} occurrence${count > 1 ? 's' : ''}`;
</script>

<style scoped>
.issue-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(136px, 1fr));
  list-style: none;
}

.issue-tile {
  --tile-accent: rgb(var(--v-theme-error));
  --tile-on-accent: rgb(var(--v-theme-onError));
  --tile-radius: 16px;
  flex-direction: column;
  align-items: flex-start;
}
</style>
