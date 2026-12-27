// Modification importante (2026-11-29) : les points sont lus avec Pinia Colada ; le store `pointStore` n'existe plus.
import { computed } from 'vue';
import { defineQuery, defineQueryOptions, useQuery } from '@pinia/colada';
import { pointService } from '@/services/pointService';
import { useAuthStore } from '@/stores/authStore';
import { firstLoad, KEYS, listOf, useWrite } from '@/queries/shared';
import { formatInstantDate } from '@/utils/formatInstant';
import { applyPendingTransfers } from '@/utils/pointsTrack';
import { sameId } from '@/utils/ids';

/** Une transaction du serveur, vue de l'utilisateur `userId` */
const toOwnTransaction = (transaction, userId) => {
  const sent = sameId(transaction.sender, userId);
  const other = sent ? transaction.receiver : transaction.sender;
  return {
    id: transaction._id,
    flow: sent ? 'sent' : 'received',
    amount: transaction.amount,
    status: transaction.status,
    type: transaction.type,
    description: transaction.description || (transaction.type === 'transfer' ? 'Transfert de points' : 'Remplacement'),
    date: formatInstantDate(transaction.createdAt),
    effectiveDate: formatInstantDate(transaction.effectiveDate),
    // L’instant tel quel, pour trier et pour la courbe des points
    effectiveAt: transaction.effectiveDate ?? transaction.createdAt,
    userId: other?._id,
    // Le compte de l’autre personne peut avoir été supprimé
    userName: other ? `${other.name} ${other.lastName}` : 'Compte supprimé',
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
  const read = listOf(query);
  const { points } = useBalance();
  // `belowMinimum` : un transfert en attente qui ferait passer le solde sous le minimum (il serait alors annulé)
  const transactions = computed(() => {
    if (typeof points.value !== 'number') return read.value;
    const short = new Set(applyPendingTransfers(points.value, read.value).short.map(({ id }) => id));
    return read.value.map((transaction) =>
      short.has(transaction.id) ? { ...transaction, belowMinimum: true } : transaction,
    );
  });
  return {
    ...query,
    loading: firstLoad(query),
    transactions,
    // Celles qui passeraient sous le minimum d'abord : les listes n'en montrent que deux
    pendingTransactions: computed(() =>
      transactions.value
        .filter((t) => t.status === 'pending')
        .sort((a, b) => Number(Boolean(b.belowMinimum)) - Number(Boolean(a.belowMinimum))),
    ),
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
