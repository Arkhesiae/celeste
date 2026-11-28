<template>
  <!-- Un panneau par membre (repliés : la liste reste courte), son en-tête dit ce qu'il contient -->
  <v-expansion-panels v-model="openedMembers" multiple variant="accordion" rounded="xl" elevation="0">
    <v-expansion-panel v-for="member in members" :key="member.userId" :value="member.userId" bg-color="surfaceContainer">
      <v-expansion-panel-title>
        <div class="d-flex align-center flex-wrap ga-2 min-width-0 flex-grow-1 mr-2">
          <span class="text-body-large font-weight-medium flex-grow-1">{{ member.name }}</span>
          <v-chip v-if="member.leftWithoutTeam" size="small" rounded="lg" color="error" variant="tonal">
            <v-icon icon="mdi-account-off-outline" start aria-hidden="true" />
            Sans équipe
          </v-chip>
          <v-chip v-for="count in countsOf(member)" :key="count.icon" size="small" rounded="lg" variant="tonal">
            <v-icon :icon="count.icon" start aria-hidden="true" />
            {{ count.value }}<span class="d-sr-only">&nbsp;{{ count.label }}</span>
          </v-chip>
        </div>
      </v-expansion-panel-title>
      <v-expansion-panel-text>
        <ImpactPreview :demands="member.demands" :entries="member.entries" />
      </v-expansion-panel-text>
    </v-expansion-panel>
  </v-expansion-panels>
</template>

<script setup>
import ImpactPreview from '@/components/Impact/ImpactPreview.vue';
import { impactCounts as countsOf } from '@/utils/impactLabels.js';

/** L'impact d'un changement qui touche plusieurs membres (position dans le cycle, suppression d'une équipe) */
const props = defineProps({
  /** `[{ userId, name, demands, entries, leftWithoutTeam? }]` */
  members: { type: Array, required: true },
});

// Un seul membre : son détail est montré d'emblée
const openedMembers = ref([]);
watch(
  () => props.members,
  (list) => {
    openedMembers.value = list.length === 1 ? [list[0].userId] : [];
  },
  { immediate: true },
);
</script>
