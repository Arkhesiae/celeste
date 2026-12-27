<template>
  <base-dialog v-model="modelValue" title="Programmer un TDS" icon="mdi-file-plus">
    <v-card-text class="mt-8">
      <div class="d-flex justify-space-between align-center py-6">
        <v-text-field
          rounded="lg"
          prepend-inner-icon="mdi-calendar"
          class="cursor-pointer"
          variant="solo"
          flat
          bg-color="background"
          :model-value="formattedDate"
          persistent-hint
          hint="Début"
          label="Date d'activation"
          readonly
        />
      </div>

      <v-date-picker
        v-model="selectedDate"
        hide-header
        flat
        elevation="0"
        class="mx-auto mt-4"
        width="100%"
        :min="minDate"
        locale="fr"
      />
    </v-card-text>

    <template #actions>
      <v-spacer />
      <v-btn
        color="primary"
        variant="tonal"
        rounded="xl"
        :disabled="!selectedDate"
        prepend-icon="mdi-clock-star-four-points-outline"
        @click="submit"
      >
        Programmer
      </v-btn>
    </template>
  </base-dialog>
</template>

<script setup>
import { Temporal } from 'temporal-polyfill';
import { DEFAULT_TIME_ZONE } from '@/utils/dayKey';
import { formatDayLong } from '@/utils/formatDay';

// ─── Emits ───────────────────────────────────────────────────────────────────
const emit = defineEmits(['on-submit']);

// ─── Props ───────────────────────────────────────────────────────────────────
const props = defineProps({
  timeZone: {
    type: String,
    default: undefined,
  },
});

// ─── Models ──────────────────────────────────────────────────────────────────
const modelValue = defineModel({ type: Boolean, required: true });

const selectedDate = ref(null);
// Premier jour activable : aujourd'hui dans le fuseau du centre (le serveur applique la même règle)
const minDate = computed(() => {
  try {
    return Temporal.Now.plainDateISO(props.timeZone || DEFAULT_TIME_ZONE).toString();
  } catch {
    return Temporal.Now.plainDateISO(DEFAULT_TIME_ZONE).toString(); // fuseau invalide
  }
});

const formattedDate = computed(() => formatDayLong(selectedDate.value));

function submit() {
  if (!selectedDate.value) return;
  emit('on-submit', selectedDate.value);
  modelValue.value = false;
}
</script>
