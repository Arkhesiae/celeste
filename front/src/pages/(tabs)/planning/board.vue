<template>
  <v-container class="pb-8">
    <MainTitle title="Tableau de service" subtitle="Qui travaille, par équipe et par vacation" />

    <ServiceBoard :center-id="centerId" />
  </v-container>
</template>

<script setup>
import { useAuthStore } from '@/stores/authStore';

const authStore = useAuthStore();

// Le centre de l'utilisateur ; l'onglet n'est proposé qu'à qui en a un (voir pages/(tabs)/planning.vue)
const centerId = authStore.userData.centerId;
</script>
