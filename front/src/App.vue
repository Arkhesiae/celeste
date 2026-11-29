<template>
  <v-app class="app-container">
    <router-view />

    <!-- Assistance : une fenêtre, ouverte de partout par useAssistanceStore().open() -->
    <AssistanceDialog />
    <!-- Compte désactivé : ouverte par useDialogStore (apiFetch, quand le serveur répond ACCOUNT_INACTIVE) -->
    <InactiveAccountDialog />
    <!-- Erreur à montrer de partout, y compris après la fin d'une session : useDialogStore().open('error', { errorTitle, errorMessage... }),
         les propriétés sont celles d'ErrorDialog -->
    <ErrorDialog
      v-bind="dialogStore.props"
      :model-value="dialogStore.isOpen('error')"
      @update:model-value="dialogStore.close()"
    />
  </v-app>
</template>

<script setup>
import { useAppInitialization } from '@/composables/useAppInitialization';
import { useDialogStore } from '@/stores/dialogStore';
import { SafeArea } from 'capacitor-plugin-safe-area';

const { initializeCenters } = useAppInitialization();
const dialogStore = useDialogStore();

// Zones de sécurité de l'appareil (encoche, barres du système) en variables CSS : `--safe-area-top`, `--safe-area-bottom`...
const applyInsets = (insets) => {
  for (const [key, value] of Object.entries(insets)) {
    document.documentElement.style.setProperty(`--safe-area-${key}`, `${value}px`);
    document.documentElement.style.setProperty(`--safe-area-inset-${key}`, `${value}px`);
    document.documentElement.style.setProperty(`safe-area-inset-${key}`, `${value}px`);
  }
};

const watchSafeArea = async () => {
  try {
    const { insets } = await SafeArea.getSafeAreaInsets();
    applyInsets(insets);

    await SafeArea.removeAllListeners();
    await SafeArea.addListener('safeAreaChanged', ({ insets: changed }) => applyInsets(changed));
  } catch {
    // Sans le plugin natif (navigateur), les variables gardent leur valeur par défaut
  }
};

onMounted(async () => {
  await watchSafeArea();
  await initializeCenters();
});
</script>

<style>
.app-container {
  /* Marges de sécurité sur les côtés (encoche en paysage) */
  padding-left: var(--safe-area-left) !important;
  padding-right: var(--safe-area-right) !important;
}

/* Remove chrome autofill color from inputs */
input:-webkit-autofill,
input:-webkit-autofill:hover,
input:-webkit-autofill:focus,
input:-webkit-autofill:active {
  transition: background-color 50000000000s ease-in-out 0s;
}

/* Le nom standard (Chrome 110, Safari 15, Firefox 86) : dans une règle à part, car un sélecteur inconnu d'une liste annule toute la règle */
input:autofill,
input:autofill:hover,
input:autofill:focus,
input:autofill:active {
  transition: background-color 50000000000s ease-in-out 0s;
}

.v-btn {
  text-transform: none;
}

@media (min-width: 1400px) {
  .v-container {
    max-width: 1400px;
  }
}
</style>
