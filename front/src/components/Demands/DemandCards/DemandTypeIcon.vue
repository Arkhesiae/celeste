<template>
  <div class="d-flex align-center" style="width: 20px" role="img" :aria-label="kind?.label">
    <v-icon
      v-for="(icon, index) in kind?.icons"
      :key="icon"
      :class="{ 'ml-n1': kind.icons.length > 1 && index === 0, 'ml-n2': index > 0 }"
      :icon="icon"
      style="top: 1px; font-size: 14px"
    />
  </div>
</template>

<script setup>
import { DEMAND_TYPES } from '@/utils/demandLabels';

// L'icône du type d'une demande ; une demande « hybride » montre les deux, qui se chevauchent
const props = defineProps({
  type: {
    type: String,
    default: undefined,
  },
});

const kind = computed(() => DEMAND_TYPES[props.type]);
</script>
