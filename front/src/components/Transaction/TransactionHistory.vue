<template>
  <div>
    <!-- Les filtres de toutes les listes (FilterChipGroup, comme la page des demandes) -->
    <FilterChipGroup v-model="selectedTransactionType" :filters="transactionFilters" class="mb-4" />

    <v-row class="">
      <!-- Colonne de gauche : Historique des transactions -->
      <v-col cols="12" md="8">
        <transition name="fade" mode="out-in">
          <v-card :key="selectedTransactionType" elevation="0" class="mb-4 pa-0" color="raised">
            <v-card-text class="pa-0">
              <v-progress-circular v-if="isLoading" indeterminate color="primary" class="mx-auto my-4" />

              <div v-else-if="filteredTransactions.length > 0" class="ga-2 d-flex flex-column">
                <TransactionItem
                  v-for="(transaction, index) in filteredTransactions"
                  :key="index"
                  :transaction="transaction"
                />
              </div>
              <div v-else class="d-flex flex-column align-center ga-2 text-medium-emphasis text-body-medium mt-4">
                <UndrawTheVoid class="art-illustration art-illustration--static" style="width: 140px" />
                <span>Aucune transaction trouvée</span>
              </div>
            </v-card-text>
          </v-card>
        </transition>
      </v-col>

      <!-- Colonne de droite : Transactions en attente -->
      <v-col cols="12" md="4">
        <v-card elevation="0" color="raised">
          <v-card-text class="pa-1">
            <h2 class="text-headline-small mb-6">Transactions en attente</h2>

            <div v-if="pendingTransactions.length > 0" class="ga-2 d-flex flex-column">
              <TransactionItem
                v-for="(transaction, index) in pendingTransactions.slice(0, 2)"
                :key="'pending-' + index"
                :transaction="transaction"
              />
            </div>
            <div v-else class="text-center text-medium-emphasis text-body-medium mt-4">
              Aucune transaction en attente
            </div>
          </v-card-text>
        </v-card>
      </v-col>
    </v-row>
  </div>
</template>

<script setup>
// Historique des transactions (filtres, liste, transactions en attente) : la sous-page du profil et la fenêtre du tableau de bord l'affichent
import { useTransactions } from '@/queries/points';

const { transactions, pendingTransactions, loading: isLoading } = useTransactions();
const selectedTransactionType = ref('all');
const countOf = (flow) => transactions.value.filter((t) => t.flow === flow).length;
const transactionFilters = computed(() => [
  { value: 'all', label: 'Toutes', count: transactions.value.length },
  { value: 'received', label: 'Reçues', count: countOf('received') },
  { value: 'sent', label: 'Envoyées', count: countOf('sent') },
]);

const filteredTransactions = computed(() => {
  const filtered =
    selectedTransactionType.value === 'all'
      ? transactions.value
      : transactions.value.filter((t) => t.flow === selectedTransactionType.value);

  // Une copie : `sort` modifierait la liste lue par la requête
  const sorted = [...filtered].sort((b, a) => {
    const dateA = a.effectiveDate;
    const dateB = b.effectiveDate;

    // Conversion du format dd/mm/yyyy en Date
    const [dayA, monthA, yearA] = dateA.split('/');
    const [dayB, monthB, yearB] = dateB.split('/');

    const dateObjA = new Date(yearA, monthA - 1, dayA);
    const dateObjB = new Date(yearB, monthB - 1, dayB);

    return dateObjA - dateObjB;
  });

  return sorted;
});
</script>

<style scoped>
.transaction-item:last-child {
  border-bottom: none;
}

.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.3s ease;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}
</style>
