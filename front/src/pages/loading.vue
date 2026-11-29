<template>
  <LoadingScreen />
</template>

<script setup>
definePage({
  meta: {
    layout: 'loading',
  },
});

import { useInitializationStore } from '@/stores/initializationStore';
import { useAppInitialization } from '@/composables/useAppInitialization';
import { onMounted } from 'vue';
import { useRouter } from 'vue-router';
const initializationStore = useInitializationStore();
const { initializeApp } = useAppInitialization();
const router = useRouter();
onMounted(async () => {
  if (!initializationStore.isAppReady) {
    await initializeApp();
  }

  // La page demandée, sinon le tableau de bord. `replace` : « retour » ne repasse pas par l'écran de chargement
  router.replace(initializationStore.takePendingRoute() || '/dashboard');
});
</script>
