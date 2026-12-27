<template>
  <!-- La carte mise en avant de la page (rôles « fixed » de Material 3, les mêmes en thème clair et sombre) -->
  <v-card elevation="0" color="primaryFixed" class="budget-card pa-6 d-flex flex-column justify-space-between ga-4">
    <ArtRadarRings tone="primary" :opacity="0.25" :decreasing="20" :origin="{ x: '100%', y: '0%' }" />

    <div class="d-flex flex-column">
      <span class="text-title-small text-onPrimaryFixedVariant">{{ TITLES[campaign.status] }}</span>
      <span class="budget-card__value font-weight-black">{{ formatEuro(campaign.remaining) }}</span>
      <span v-if="campaign.remaining < 0" class="d-flex align-center ga-1 text-body-small font-weight-bold">
        <v-icon icon="mdi-alert" size="16" aria-hidden="true" /> Budget dépassé
      </span>
      <span v-else class="text-body-small text-onPrimaryFixedVariant">
        {{ percentage }} % des {{ formatEuro(envelope) }} disponibles
      </span>
    </div>

    <v-progress-linear
      :model-value="percentage"
      color="onPrimaryFixedVariant"
      height="12"
      rounded
      aria-label="Part du budget restante"
    />

    <dl class="d-flex flex-column ga-1 text-body-small">
      <div v-for="line in lines" :key="line.label" class="d-flex justify-space-between ga-4">
        <dt class="text-onPrimaryFixedVariant">{{ line.label }}</dt>
        <dd class="font-weight-bold text-no-wrap">{{ line.value }}</dd>
      </div>
    </dl>

    <v-chip-group v-if="campaigns.length > 1" v-model="selected" mandatory aria-label="Campagne">
      <v-chip v-for="item in campaigns" :key="item.index" :value="item.index" size="small" filter>
        Campagne {{ item.index }}
      </v-chip>
    </v-chip-group>
    <span v-else class="text-label-small text-onPrimaryFixedVariant">{{ since }}</span>
  </v-card>
</template>

<script setup>
import { formatDayLong } from '@/utils/formatDay';
import { formatEuro } from '@/utils/funding';

const props = defineProps({
  // Les campagnes de `useFunding`, de la plus ancienne à la plus récente
  campaigns: { type: Array, required: true },
});

// L'index de la campagne affichée
const selected = defineModel({ type: Number, required: true });

const TITLES = { en_cours: 'Budget actuel', a_venir: 'Montant prévisionnel', termine: 'Restant non utilisé' };

const campaign = computed(() => props.campaigns[selected.value]);
const envelope = computed(() => campaign.value.montant + campaign.value.previousRemainder);
const percentage = computed(() =>
  envelope.value > 0 ? Math.max(0, Math.min(100, Math.round((campaign.value.remaining / envelope.value) * 100))) : 0,
);
const since = computed(() => `${campaign.value.description}, depuis le ${formatDayLong(campaign.value.date)}`);

const lines = computed(() => {
  const { index, montant, spent, previousRemainder } = campaign.value;
  const carried = previousRemainder
    ? [{ label: 'Reste de la campagne précédente', value: formatEuro(previousRemainder) }]
    : [];
  return [
    ...carried,
    { label: `Budget de la campagne ${index}`, value: formatEuro(montant) },
    { label: 'Dépenses', value: `− ${formatEuro(spent)}` },
  ];
});
</script>

<style scoped>
.budget-card {
  isolation: isolate;
}

.budget-card__value {
  font-size: 3.5rem;
  line-height: 1.1;
}
</style>
