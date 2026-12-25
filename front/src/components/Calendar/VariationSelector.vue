<template>
  <div v-if="!isRestDay" class="mt-4 d-flex ga-2 align-center justify-space-between align-self-end">
    <v-tooltip v-if="inPast && isShift" text="MDDA" location="top">
      <template #activator="{ props: tooltipProps }">
        <v-btn
          v-bind="tooltipProps"
          icon
          size="small"
          variant="flat"
          color="primary"
          class="selected"
          @click="emit('register-mdda')"
        >
          <v-icon>mdi-clock-fast</v-icon>
        </v-btn>
      </template>
    </v-tooltip>

    <v-tooltip v-if="!isShift && presence === 'present'" text="Modifier l'horaire" location="top">
      <template #activator="{ props: tooltipProps }">
        <v-btn
          v-bind="tooltipProps"
          icon
          size="small"
          variant="flat"
          color="primary"
          class="selected"
          @click="emit('patch-hours')"
        >
          <v-icon>mdi-clock-edit-outline</v-icon>
        </v-btn>
      </template>
    </v-tooltip>

    <div v-if="isShift" class="d-flex align-center ga-2 chips-container">
      <div class="d-flex align-center chips-container-alt">
        <v-tooltip v-for="v in variations" :key="v._id" :text="`${v.startTime} - ${v.endTime}`" location="top">
          <template #activator="{ props: tooltipProps }">
            <v-btn
              v-bind="tooltipProps"
              icon
              size="small"
              variant="flat"
              :color="isVariationSelected(v) ? 'primary' : 'surfaceContainerHigh'"
              :class="isVariationSelected(v) ? 'selected' : ''"
              :loading="pending === `variation:${v._id}`"
              @click="emit('select-variation', v)"
            >
              {{ v.name }}
            </v-btn>
          </template>
        </v-tooltip>

        <v-tooltip v-if="isShift" text="VIC" location="top">
          <template #activator="{ props: tooltipProps }">
            <v-btn
              v-bind="tooltipProps"
              size="small"
              variant="flat"
              :color="status === 'vic' ? 'secondary' : 'surfaceContainerHigh'"
              :loading="pending === 'vic'"
              @click="emit('register-vic')"
            >
              VIC
            </v-btn>
          </template>
        </v-tooltip>

        <v-tooltip
          v-if="isShift"
          :text="presence !== 'present' ? 'Annuler l\'absence' : 'Déclarer une absence'"
          location="top"
        >
          <template #activator="{ props: tooltipProps }">
            <v-btn
              v-bind="tooltipProps"
              :color="presence !== 'present' ? 'error' : 'surfaceContainerHigh'"
              :class="presence !== 'present' ? 'selected' : ''"
              icon
              rounded="lg"
              size="small"
              flat
              :loading="pending === 'absence'"
              @click="emit('register-absence')"
            >
              <v-icon>mdi-cancel</v-icon>
            </v-btn>
          </template>
        </v-tooltip>
      </div>
    </div>
  </div>
</template>

<script setup>
import { sameId } from '@/utils/ids';

const props = defineProps({
  isRestDay: {
    type: Boolean,
    required: true,
  },
  inPast: {
    type: Boolean,
    default: false,
  },
  isShift: {
    type: Boolean,
    default: false,
  },
  // present, released (dispo), unconfirmed (jour facultatif non confirmé) ou replaced (a cédé sa vacation)
  presence: {
    type: String,
    default: 'present',
  },
  hasNoDemand: {
    type: Boolean,
    default: false,
  },
  status: {
    type: String,
    default: '',
  },
  variations: {
    type: Array,
    default: () => [],
  },
  selectedVariation: {
    type: [Object, String],
    default: null,
  },
  // Le bouton dont l'écriture est en cours (`variation:<id>`, `vic`, `absence`) : il charge, les autres sont inactifs
  pending: {
    type: String,
    default: null,
  },
});

const emit = defineEmits(['register-mdda', 'patch-hours', 'select-variation', 'register-vic', 'register-absence']);

const isVariationSelected = (variation) => sameId(props.selectedVariation, variation);
</script>

<style scoped>
.chips-container {
  transition: opacity 0.5s ease-in-out;

  padding: 0px;
  overflow-x: auto;
  overflow-y: hidden;
  white-space: nowrap;
  scrollbar-width: none;
}

.chips-container::-webkit-scrollbar {
  display: none;
}

.chips-container-alt {
  display: flex;
  gap: 2px;
  overflow-x: auto;
  overflow-y: hidden;
  transition: opacity 0.5s ease-in-out;
  white-space: nowrap;
  scrollbar-width: none;
}

.chips-container-alt::-webkit-scrollbar {
  display: none;
}

.chips-container-alt .v-btn {
  border-radius: 8px !important;
  transition:
    border-radius var(--motion-expressive-fast-spatial),
    background-color var(--motion-expressive-fast-effects);
}

.chips-container-alt .v-btn:first-child:not(.selected) {
  border-radius: 24px 8px 8px 24px !important;
}

.chips-container-alt .v-btn:last-child:not(.selected) {
  border-radius: 8px 24px 24px 8px !important;
}

.chips-container-alt .v-btn.selected {
  border-radius: 24px !important;
}

/* This now clearly overrides .selected for last child */
.chips-container-alt .v-btn:last-child.selected {
  border-radius: 8px !important;
}
</style>
