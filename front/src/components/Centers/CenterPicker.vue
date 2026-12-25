<template>
  <v-select
    v-if="authStore.isMaster"
    v-model="modelValue"
    :items="centers"
    :item-props="(center) => ({ title: center.name, subtitle: center.OACI })"
    item-value="_id"
    label="Sélectionner un centre"
    variant="solo-filled"
    rounded="xl"
    flat
    min-width="200px"
    max-width="300px"
  />
</template>

<script setup>
import { useCenters } from '@/queries/centers';
import { useAuthStore } from '@/stores/authStore';

// Le choix du centre affiché, pour l'administrateur principal seulement : les autres n'en ont qu'un et ne voient rien
const modelValue = defineModel({ type: String, default: null });

const { centers } = useCenters();
const authStore = useAuthStore();
</script>
