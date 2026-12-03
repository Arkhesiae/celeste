<template>
  <v-card elevation="0" color="surfaceContainer" class="pa-6 d-flex flex-column ga-4">
    <div class="d-flex flex-column">
      <span class="text-body-small text-uppercase text-disabled">{{ label }}</span>
      <span class="text-title-medium font-weight-bold">{{ title }}</span>
    </div>

    <ul class="week" role="list">
      <li v-for="day in days" :key="day.weekday" class="week__day" :title="day.description">
        <span class="text-label-small" aria-hidden="true">{{ day.count || '' }}</span>
        <div class="week__track" aria-hidden="true">
          <div class="week__bar" :class="{ 'week__bar--peak': day.peak }" :style="{ height: `${day.height}%` }" />
        </div>
        <span
          class="text-label-small text-medium-emphasis"
          :class="{ 'font-weight-black': day.peak }"
          aria-hidden="true"
        >
          {{ day.initial }}
        </span>
        <span class="d-sr-only">{{ day.description }}</span>
      </li>
    </ul>

    <div v-if="topShift" class="d-flex align-center ga-3">
      <ShapeBadge shape="pentagon" tone="tertiary" size="48px">{{ topShift.name }}</ShapeBadge>
      <div class="d-flex flex-column min-width-0">
        <span class="text-body-medium font-weight-bold">Vacation la plus demandée</span>
        <span class="text-body-small text-medium-emphasis text-truncate">
          {{ topShift.name }} · {{ topShift.count }} demande{{ topShift.count > 1 ? 's' : '' }}
        </span>
      </div>
    </div>
  </v-card>
</template>

<script setup>
const props = defineProps({
  // [{ weekday: 1 (lundi) à 7, count }]
  weekdays: { type: Array, required: true },
  // { name, count } ou null
  topShift: { type: Object, default: null },
  label: { type: String, default: 'Demandes par jour de semaine' },
});

const NAMES = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];

const highest = computed(() => Math.max(0, ...props.weekdays.map((day) => day.count)));

const days = computed(() =>
  props.weekdays.map(({ weekday, count }) => ({
    weekday,
    count,
    initial: NAMES[weekday - 1].slice(0, 1).toUpperCase(),
    height: highest.value ? (count / highest.value) * 100 : 0,
    peak: count > 0 && count === highest.value,
    description: `${NAMES[weekday - 1]} : ${count} demande${count > 1 ? 's' : ''}`,
  })),
);

const title = computed(() => {
  const peaks = days.value.filter((day) => day.peak);
  if (!peaks.length) return 'Pas encore de demandes';
  return peaks.length === 1 ? `Le ${NAMES[peaks[0].weekday - 1]} est le plus demandé` : 'Plusieurs jours à égalité';
});
</script>

<style scoped>
.week {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 4px;
  list-style: none;
  padding: 0;
}

.week__day {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
}

.week__track {
  display: flex;
  align-items: flex-end;
  justify-content: center;
  align-self: stretch;
  height: 72px;
  border-bottom: 1px solid rgb(var(--v-theme-outlineVariant));
}

/* Une seule teinte : le jour le plus chargé est plein, les autres atténués */
.week__bar {
  width: min(18px, 70%);
  border-radius: 4px 4px 0 0;
  background: rgba(var(--v-theme-primary), 0.45);
}

.week__bar--peak {
  background: rgb(var(--v-theme-primary));
}
</style>
