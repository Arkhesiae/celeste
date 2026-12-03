<template>
  <v-container class="pa-4">
    <MainTitle title="Historique des transactions" subtitle="Voir toutes les transactions" />

    <TransactionHistoryList class="mt-16" />
  </v-container>
</template>

<script setup>
// Importé sous un autre nom : dans ce fichier, « TransactionHistory » désigne la page elle-même, qui s’appellerait sans fin
import TransactionHistoryList from '@/components/Transaction/TransactionHistory.vue';

// Sous-page du profil : layout `alternative`, dont la barre porte la flèche de retour vers l'onglet
definePage({ meta: { layout: 'alternative' } });
</script>
