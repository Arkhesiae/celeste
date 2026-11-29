// Modification importante (2026-11-29) :
//  - les lectures lèvent leurs erreurs au lieu de les avaler ; l'appelant décide quoi en faire ;
//  - après un transfert réussi, une relecture ratée ne fait plus croire que le transfert a échoué ;
//  - le solde et l'historique ont chacun leur suivi (l'un n'annule pas l'autre) et ignorent les réponses en retard ;
//  - les dates sont formatées par `utils/formatDate.js`, comme partout ailleurs.
import { defineStore, acceptHMRUpdate } from 'pinia';
import { computed, ref } from 'vue';
import { pointService } from '@/services/pointService';
import { useAuthStore } from '@/stores/authStore';
import { useLatestRequest } from '@/composables/useLatestRequest';
import formatDate from '@/utils/formatDate';

/** Une transaction du serveur, vue de l'utilisateur `userId` */
const toOwnTransaction = (transaction, userId) => {
  const sent = transaction.sender._id === userId;
  const other = sent ? transaction.receiver : transaction.sender;
  return {
    flow: sent ? 'sent' : 'received',
    amount: transaction.amount,
    status: transaction.status,
    type: transaction.type,
    description: transaction.description || (transaction.type === 'transfer' ? 'Transfert de points' : 'Remplacement'),
    date: formatDate(transaction.createdAt),
    effectiveDate: formatDate(transaction.effectiveDate),
    userId: other?._id,
    userName: other?.name + ' ' + other?.lastName,
  };
};

export const usePointStore = defineStore('points', () => {
  const authStore = useAuthStore();

  // État : `points` reste `undefined` tant que le solde n'est pas lu
  const points = ref();
  const transactions = ref([]);
  const requests = useLatestRequest();

  // Getters
  const pendingTransactions = computed(() => transactions.value.filter((t) => t.status === 'pending'));
  const processedTransactions = computed(() => transactions.value.filter((t) => t.status === 'completed'));

  // Lectures
  function fetchUserPoints() {
    return requests.run(
      () => pointService.getUserPoints(authStore.userData.userId),
      (data) => (points.value = data.points),
      'points',
    );
  }

  function fetchTransactions() {
    const userId = authStore.userData.userId;
    return requests.run(
      () => pointService.getTransactionHistory(userId),
      (data) => (transactions.value = data.map((t) => toOwnTransaction(t, userId))),
      'transactions',
    );
  }

  /** Solde et historique relus après une action qui les change ; un échec est seulement journalisé */
  function refresh() {
    return Promise.all([fetchUserPoints(), fetchTransactions()]).catch((error) =>
      console.error('Erreur lors de la relecture des points :', error),
    );
  }

  // Écriture
  function transferPoints(toUserId, amount, description = '') {
    return requests.track(async () => {
      await pointService.transferPoints(toUserId, amount, description);
      await refresh();
    });
  }

  // Fin de session
  function clearAccountData() {
    requests.cancel();
    points.value = undefined;
    transactions.value = [];
  }

  return {
    points,
    transactions,
    pendingTransactions,
    processedTransactions,
    isLoading: requests.isPending,
    fetchUserPoints,
    fetchTransactions,
    refresh,
    transferPoints,
    clearAccountData,
  };
});

if (import.meta.hot) import.meta.hot.accept(acceptHMRUpdate(usePointStore, import.meta.hot));
