<template>
  <!-- Le badge de fin du parcours de découverte, à côté d'un nom ; rien tant qu'il n'est pas acquis -->
  <v-chip
    v-if="earned"
    color="secondary"
    variant="flat"
    size="x-small"
    rounded="lg"
    prepend-icon="mdi-crown"
    class="flex-grow-0 flex-shrink-0 font-weight-bold"
    title="Badge « Remplaçant légende » : parcours de découverte terminé"
  >
    Remplaçant légende
  </v-chip>
</template>

<script setup>
defineProps({
  // `user.onboarding?.completedAt` pour un collègue, `hasBadge` de `useOnboarding` pour soi
  earned: {
    type: [Boolean, String],
    default: false,
  },
});
</script>
