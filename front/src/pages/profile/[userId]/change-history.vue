<template>
  <v-container class="pa-4">
    <MainTitle title="Historique des changements d'équipe" subtitle="Voir tous les changements d'équipe" />

    <!-- Les filtres de toutes les listes (FilterChipGroup, comme la page des demandes) -->
    <FilterChipGroup v-model="selectedChangeType" :filters="changeFilters" class="mb-4" />

    <v-row>
      <v-col cols="12">
        <transition name="fade" mode="out-in">
          <v-card :key="selectedChangeType" elevation="0" class="mb-4 pa-0" color="raised">
            <v-card-text class="pa-0">
              <v-progress-circular v-if="isLoading" indeterminate color="primary" class="mx-auto my-4" />

              <div v-else-if="filteredOccurrences.length > 0">
                <v-card
                  v-for="(occurrence, index) in filteredOccurrences"
                  :key="index"
                  :color="occurrence.status === 'pending' ? 'surfaceContainerHigh' : 'surfaceContainer'"
                  flat
                  rounded="lg"
                  class="occurrence-item pa-4 d-flex justify-space-between align-center py-2 mb-2"
                  :class="occurrence.status === 'pending' ? 'opacity-50' : ''"
                >
                  <div class="d-flex align-center">
                    <v-icon :color="occurrence.type === 'Renfort' ? 'primary' : 'secondary'" class="mr-2">
                      {{ occurrence.type === 'Renfort' ? 'mdi-handshake-outline' : 'mdi-account-switch-outline' }}
                    </v-icon>
                    <div>
                      <div class="text-body-medium">
                        {{ occurrence.type === 'Renfort' ? 'Renfort de' : 'Changement vers' }} l'équipe
                        {{ occurrence.teamName }}
                      </div>
                      <div class="text-body-small text-medium-emphasis">
                        <div v-if="occurrence.type === 'Renfort'">
                          Du {{ formatDayLong(teamOccurrenceDays(occurrence).from) }} au
                          {{ formatDayLong(teamOccurrenceDays(occurrence).to) }}
                        </div>
                        <div v-else>À partir du {{ formatDayLong(teamOccurrenceDays(occurrence).from) }}</div>
                      </div>
                    </div>
                  </div>
                  <div v-if="occurrence.status === 'cancelled'">
                    <span class="text-body-small text-medium-emphasis mr-2">Annulé</span>
                    <v-icon color="error" class="mr-2"> mdi-close-circle-outline </v-icon>
                  </div>
                  <div
                    v-else-if="occurrence.type === 'Renfort' && teamOccurrenceDays(occurrence).to >= todayInCenter()"
                    class="text-body-small text-medium-emphasis"
                  >
                    En cours
                  </div>
                  <div v-else class="text-body-small text-medium-emphasis">Effectué</div>
                </v-card>
              </div>
              <div v-else class="text-center text-medium-emphasis text-body-medium mt-4">
                Aucun changement d'équipe trouvé
              </div>
            </v-card-text>
          </v-card>
        </transition>
      </v-col>
    </v-row>
  </v-container>
</template>

<script setup>
// Sous-page du profil : layout `alternative`, dont la barre porte la flèche de retour vers l'onglet
definePage({ meta: { layout: 'alternative' } });

import { teamOccurrenceDays } from '@/utils/dayKey';
import { formatDayLong } from '@/utils/formatDay';
import { todayInCenter } from '@/queries/centers';
import { useMyTeamOccurrences } from '@/queries/teams';
// import { useRouter } from 'vue-router';

const { teamOccurrences, loading: isLoading } = useMyTeamOccurrences();
const selectedChangeType = ref('all');

const occurrences = computed(() => {
  return (teamOccurrences.value?.allOccurrences ?? []).filter((o) => teamOccurrenceDays(o).from <= todayInCenter());
});

const countOf = (type) => occurrences.value.filter((o) => o.type === type).length;
const changeFilters = computed(() => [
  { value: 'all', label: 'Tous', count: occurrences.value.length },
  { value: 'Changement', label: 'Changements', count: countOf('Changement') },
  { value: 'Renfort', label: 'Renforts', count: countOf('Renfort') },
]);

const filteredOccurrences = computed(() => {
  const filtered =
    selectedChangeType.value === 'all'
      ? occurrences.value
      : occurrences.value.filter((o) => o.type === selectedChangeType.value);

  return filtered.toSorted((a, b) => {
    return (teamOccurrenceDays(b).from ?? '').localeCompare(teamOccurrenceDays(a).from ?? '');
  });
});
</script>

<style scoped>
.occurrence-item {
  border-radius: 16px !important;
}

.occurrence-item:last-child {
  border-bottom: none;
}

.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.3s ease;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}
</style>
