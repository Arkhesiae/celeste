// Modification importante (2026-11-29) : les points sont lus avec Pinia Colada ; le store `pointStore` n'existe plus.
import { computed } from 'vue';
import { defineQuery, defineQueryOptions, useQuery } from '@pinia/colada';
import { pointService } from '@/services/pointService';
import { useAuthStore } from '@/stores/authStore';
import { firstLoad, KEYS, listOf, useWrite } from '@/queries/shared';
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
    // L’instant tel quel, pour la courbe des points
    effectiveAt: transaction.effectiveDate ?? transaction.createdAt,
    userId: other?._id,
    userName: other?.name + ' ' + other?.lastName,
  };
};

export const balanceQuery = defineQueryOptions((userId) => ({
  key: [...KEYS.points, 'balance', userId ?? ''],
  query: () => pointService.getUserPoints(userId),
  enabled: !!userId,
}));

export const transactionsQuery = defineQueryOptions((userId) => ({
  key: [...KEYS.points, 'transactions', userId ?? ''],
  query: async () =>
    (await pointService.getTransactionHistory(userId)).map((transaction) => toOwnTransaction(transaction, userId)),
  enabled: !!userId,
}));

/** Mon solde ; `points` reste `undefined` tant qu'il n'est pas lu */
export const useBalance = defineQuery(() => {
  const authStore = useAuthStore();
  const query = useQuery(() => balanceQuery(authStore.userData.userId));
  return { ...query, points: computed(() => query.data.value?.points) };
});

export function useTransactions() {
  const authStore = useAuthStore();
  const query = useQuery(() => transactionsQuery(authStore.userData.userId));
  const transactions = listOf(query);
  return {
    ...query,
    loading: firstLoad(query),
    transactions,
    pendingTransactions: computed(() => transactions.value.filter((t) => t.status === 'pending')),
    processedTransactions: computed(() => transactions.value.filter((t) => t.status === 'completed')),
  };
}

export function usePointActions() {
  return {
    transferPoints: useWrite(
      (toUserId, amount, description = '') => pointService.transferPoints(toUserId, amount, description),
      [KEYS.points, KEYS.users, KEYS.stats, KEYS.onboarding],
    ),
  };
}
