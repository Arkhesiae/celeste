<template>
  <div class="filter-chip-group d-flex flex-column ga-2">
    <v-slide-group v-model="modelValue" mandatory>
      <!-- Filtres : un seul est choisi à la fois (la valeur du v-model) -->
      <v-slide-group-item
        v-for="filter in filters"
        :key="filter.value"
        v-slot="{ isSelected, toggle }"
        :value="filter.value"
      >
        <v-chip
          class="justify-center font-weight-medium ga-1 align-center chip-custom"
          :class="['chip-custom mr-2', isSelected && 'chip-selected', isSelected && filter.color && 'chip-error']"
          variant="tonal"
          rounded="pill"
          :selected="isSelected"
          @click="toggle"
        >
          <div class="d-flex align-center ga-1 text-label-medium">
            <v-icon v-if="isSelected">mdi-check</v-icon>

            {{ filter.label }}
          </div>
          <template v-if="filter.count" #append>
            <span class="font-weight-bold" style="font-size: 0.685rem !important">
              {{ filter.count }}
            </span>
          </template>
        </v-chip>
      </v-slide-group-item>
    </v-slide-group>

    <!-- Tri et recherche, sur leur propre ligne : le critère et l'ordre choisis, et le texte cherché, sont des v-model de plus -->
    <div v-if="sortOptions.length || searchable" class="d-flex align-center flex-wrap ga-2">
      <SortSplitButton
        v-if="sortOptions.length"
        v-model:sort="sort"
        v-model:order="sortOrder"
        :options="sortOptions"
        :label="sortLabel"
      />
      <v-text-field
        v-if="searchable"
        v-model="search"
        :placeholder="searchLabel"
        :aria-label="searchLabel"
        prepend-inner-icon="mdi-magnify"
        variant="solo-filled"
        flat
        rounded="pill"
        density="compact"
        single-line
        hide-details
        clearable
        class="filter-search"
      />
    </div>
  </div>
</template>

<script setup>
// Trois liaisons à double sens : le filtre choisi (`v-model`, la valeur d'un des `filters`), le critère de tri choisi (`v-model:sort`, un des
// `sortOptions`, objets `{ text, tag }`) et l'ordre (`v-model:sort-order`, 'asc' ou 'desc'). Sans liaison du parent, chacun garde son état ici.
const modelValue = defineModel({ type: String, required: true });
const sort = defineModel('sort', { type: Object, default: null });
const sortOrder = defineModel('sortOrder', { type: String, default: 'asc' });
// Le texte cherché (`v-model:search`), avec `searchable` : le même champ de recherche pour toutes les listes filtrées
const search = defineModel('search', { type: String, default: '' });

const props = defineProps({
  filters: {
    type: Array,
    default: () => [],
  },
  sortOptions: {
    type: Array,
    default: () => [],
  },
  sortLabel: {
    type: String,
    default: 'Trier par',
  },
  searchable: {
    type: Boolean,
    default: false,
  },
  searchLabel: {
    type: String,
    default: 'Rechercher',
  },
});

// sans critère choisi au départ, le premier
if (!sort.value && props.sortOptions.length) sort.value = props.sortOptions[0];
</script>

<style scoped>
/* Dans un conteneur flex (ici et chez le parent) un élément ne descend pas sous la largeur de son contenu (`min-width: auto`) : le groupe de chips
   prenait alors la largeur de tous ses chips au lieu de celle disponible, et ne défilait plus. `min-width: 0` lui rend la largeur de son parent. */
.filter-chip-group {
  width: 100%;
  min-width: 0;
}

.filter-chip-group :deep(.v-slide-group) {
  min-width: 0;
  max-width: 100%;
}

/* La recherche : à côté du tri, elle prend la place qui reste, sans dépasser 360 px */
.filter-search {
  flex: 1 1 200px;
  max-width: 360px;
}

.chip-custom {
  background-color: rgba(var(--v-theme-surfaceContainerHigh), 1) !important;
  color: rgba(var(--v-theme-onBackground), 0.7) !important;
  font-size: 0.75rem !important;
}

.chip-custom.chip-selected {
  background-color: rgba(var(--v-theme-primary), 0.1) !important;
  color: rgba(var(--v-theme-primary), 0.8) !important;
  border-radius: 12px !important;
}

.chip-custom.chip-selected.chip-error {
  background-color: rgba(var(--v-theme-error), 0.1) !important;
  color: rgba(var(--v-theme-error), 0.8) !important;
}
</style>
