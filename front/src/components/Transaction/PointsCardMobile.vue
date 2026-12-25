<template>
  <v-card color="surfaceContainer" flat class="points-card" @click="$emit('click')">
    <div class="d-flex align-center pa-4 ga-4">
      <PointIcon :size="40" />

      <div class="d-flex align-center justify-space-between flex-grow-1">
        <div>
          <p class="text-body-medium font-weight-bold mb-0">Mes points</p>
          <p class="text-body-small text-disabled mt-n1">Membre</p>
        </div>

        <div class="text-right">
          <p class="text-body-medium font-weight-bold mb-0">{{ points.toLocaleString() }}</p>
          <p class="text-body-small text-medium-emphasis mt-n1">
            {{ pendingTransactions.length }} transactions en attente
          </p>
        </div>
      </div>

      <v-icon color="medium-emphasis" size="16">mdi-chevron-right</v-icon>
    </div>
  </v-card>
</template>

<script setup>
import { useBalance, useTransactions } from '@/queries/points';

const { points } = useBalance();
const { pendingTransactions } = useTransactions();

defineEmits(['click']);
</script>

<style scoped>
.points-card {
  cursor: pointer;
  transition: border-color 0.15s;
}

.points-card:active {
  transform: scale(0.98);
}
</style>
