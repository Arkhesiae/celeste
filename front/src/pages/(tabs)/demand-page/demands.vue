<template>
  <v-container>
    <!-- En-tête -->

    <MainTitle v-if="!smAndDown" title="Demandes" subtitle="Créer et consulter les demandes de rempla">
      <template #actions>
        <v-btn color="primary" prepend-icon="mdi-book-open-variant" @click="showRulesDialog = true">
          Règles de travail
        </v-btn>
      </template>
    </MainTitle>

    <!-- Mobile : bouton d'action flottant ; order="1" le place au-dessus de la barre de navigation du bas (même ordre 0 = dessous) -->
    <v-fab
      v-if="smAndDown"
      app
      layout
      :order="1"
      location="bottom end"
      flat
      elevation="0"
      rounded="24"
      color="primary"
      icon="mdi-book-open-variant"
      aria-label="Règles de travail"
      title="Règles de travail"
      @click="showRulesDialog = true"
    />

    <router-view />

    <RulesDialog v-model="showRulesDialog" />
  </v-container>
</template>

<script setup>
import { useScrollRestoration } from 'vue-router/experimental';

// Onglet du bas : racine de ses pages, il retrouve son défilement (router/scrollRestoration.js)
definePage({ meta: { tab: 'demands' } });
useScrollRestoration();

import { useDisplay } from 'vuetify';

const { smAndDown } = useDisplay();

const showRulesDialog = ref(false);
</script>
