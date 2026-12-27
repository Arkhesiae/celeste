<template>
  <v-card elevation="0" color="surfaceContainer" class="pa-6 d-flex flex-column ga-4">
    <div class="d-flex flex-column">
      <span class="text-title-small text-primary">Dépenses par mois</span>
      <span class="text-title-medium font-weight-bold">{{ title }}</span>
    </div>

    <!-- Une seule série : le montant est écrit au-dessus de chaque barre, le mois choisi reste plein -->
    <ul class="bars" role="list">
      <li v-for="bar in bars" :key="bar.month">
        <button
          type="button"
          class="bars__button"
          :aria-label="bar.description"
          :aria-pressed="bar.month === selected"
          :title="bar.description"
          @click="emit('select', bar.month)"
        >
          <span class="bars__value text-label-small font-weight-bold" aria-hidden="true">{{ bar.value }}</span>
          <span class="bars__track" aria-hidden="true">
            <span
              class="bars__bar"
              :class="{ 'bars__bar--muted': selected && bar.month !== selected }"
              :style="{ height: `${bar.height}%` }"
            />
          </span>
          <span class="text-label-small text-medium-emphasis" aria-hidden="true">
            <span class="bars__short">{{ bar.short }}</span>
            <span class="bars__narrow">{{ bar.narrow }}</span>
          </span>
          <span class="bars__year text-label-small text-disabled" aria-hidden="true">{{ bar.year }}</span>
        </button>
      </li>
    </ul>
    <span class="text-label-small text-medium-emphasis">En euros, arrondis. Choisissez un mois pour le détailler.</span>
  </v-card>
</template>

<script setup>
import { formatDayWith } from '@/utils/formatDay';
import { formatEuro } from '@/utils/funding';

const props = defineProps({
  // [{ month: 'AAAA-MM', total }], consécutifs
  months: { type: Array, required: true },
  // Le mois mis en avant, ou null
  selected: { type: String, default: null },
  title: { type: String, required: true },
});

const emit = defineEmits(['select']);

const highest = computed(() => Math.max(1, ...props.months.map((month) => month.total)));

const bars = computed(() =>
  props.months.map(({ month, total }, index) => {
    const day = `${month}-01`;
    return {
      month,
      value: total ? Math.max(1, Math.round(total)) : '',
      height: (total / highest.value) * 100,
      short: formatDayWith(day, { month: 'short' }),
      narrow: formatDayWith(day, { month: 'narrow' }),
      year: index === 0 || month.endsWith('-01') ? month.slice(0, 4) : '',
      description: `${formatDayWith(day, { month: 'long', year: 'numeric' })} : ${formatEuro(total)}`,
    };
  }),
);
</script>

<style scoped>
.bars {
  display: grid;
  grid-auto-flow: column;
  grid-auto-columns: minmax(20px, 1fr);
  gap: 2px;
  list-style: none;
  padding: 0;
  overflow-x: auto;
  container-type: inline-size;
}

.bars__button {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  width: 100%;
  padding: 4px 0;
  border: 0;
  background: transparent;
  color: inherit;
  border-radius: 12px;
  cursor: pointer;
}

@media (hover: hover) {
  .bars__button:hover {
    background: rgba(var(--v-theme-onSurface), 0.05);
  }
}

.bars__button:focus-visible {
  outline: 2px solid rgb(var(--v-theme-primary));
  outline-offset: -2px;
}

.bars__value,
.bars__year {
  min-height: 1.5em;
}

/* La ligne de base, commune à toutes les barres */
.bars__track {
  display: flex;
  align-items: flex-end;
  justify-content: center;
  align-self: stretch;
  height: 140px;
  border-bottom: 1px solid rgb(var(--v-theme-outlineVariant));
}

.bars__bar {
  display: block;
  width: min(24px, 70%);
  border-radius: 4px 4px 0 0;
  background: rgb(var(--v-theme-primary));
}

.bars__bar--muted {
  background: rgba(var(--v-theme-primary), 0.35);
}

.bars__narrow {
  display: none;
}

/* Trop étroit pour « janv. » : l'initiale du mois */
@container (max-width: 480px) {
  .bars__short {
    display: none;
  }

  .bars__narrow {
    display: inline;
  }
}
</style>
