<template>
  <v-card elevation="0" class="figures-card pa-6 d-flex flex-column justify-space-between ga-4">
    <ArtRadarRings tone="primary" :opacity="0.25" :decreasing="20" :origin="{ x: '0%', y: '100%' }" />

    <div class="d-flex flex-column">
      <span class="text-title-small opacity-80">Coût par utilisateur et par an</span>
      <span class="figures-card__value font-weight-black">{{ perUser }}</span>
    </div>

    <dl class="d-flex flex-column ga-1 text-body-small">
      <div v-for="line in lines" :key="line.label" class="d-flex justify-space-between ga-4">
        <dt class="opacity-80">{{ line.label }}</dt>
        <dd class="font-weight-bold text-no-wrap">{{ line.value }}</dd>
      </div>
    </dl>
  </v-card>
</template>

<script setup>
import { useFunding } from '@/composables/useFunding';
import { usePublicStats } from '@/queries/stats';
import { formatEuro } from '@/utils/funding';

const { totalAnnualCosts } = useFunding();
// Sans le nombre d'utilisateurs, la carte reste affichée sans le coût par personne
const { totalUsers } = usePublicStats();

const rounded = (amount) => Math.round(amount * 100) / 100;

const perUser = computed(() => (totalUsers.value ? formatEuro(rounded(totalAnnualCosts / totalUsers.value)) : '–'));

const lines = computed(() => [
  { label: 'Utilisateurs actifs', value: totalUsers.value || '–' },
  { label: 'Coûts récurrents par an', value: formatEuro(totalAnnualCosts) },
  { label: 'Soit par mois', value: formatEuro(rounded(totalAnnualCosts / 12)) },
]);
</script>

<style scoped>
.figures-card {
  isolation: isolate;
  background: rgb(var(--v-theme-tertiary));
  color: rgb(var(--v-theme-onTertiary));
}

.figures-card__value {
  font-size: 3.5rem;
  line-height: 1.1;
}
</style>
