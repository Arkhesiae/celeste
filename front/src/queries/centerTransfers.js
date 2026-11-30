// Modification importante (2026-11-29) : les mutations de centre sont lues avec Pinia Colada ; le store `centerTransferStore`
// n'existe plus.
import { computed } from 'vue';
import { useQuery } from '@pinia/colada';
import { centerTransferService } from '@/services/centerTransferService';
import { useAuthStore } from '@/stores/authStore';
import { firstLoad, KEYS, listOf, PEOPLE_CHANGE, useWrite } from '@/queries/shared';

/** Ma demande en cours ; `null` ou `undefined` sans demande */
export function useMyTransfer() {
  const query = useQuery({ key: [...KEYS.transfers, 'mine'], query: () => centerTransferService.getMine() });
  return { ...query, mine: query.data };
}

/** Les demandes de mon centre (administrateurs) ; `pendingCount` : celles que je peux accepter */
export function useTransferRequests() {
  const authStore = useAuthStore();
  const query = useQuery(() => ({
    key: [...KEYS.transfers, 'list'],
    query: () => centerTransferService.list(),
    enabled: !!authStore.userData.isAdmin,
  }));
  const transfers = listOf(query);
  return {
    ...query,
    loading: firstLoad(query),
    transfers,
    pendingCount: computed(() => transfers.value.filter((transfer) => transfer.canAccept).length),
  };
}

export function useTransferActions() {
  return {
    request: useWrite((demand) => centerTransferService.request(demand), [KEYS.transfers]),
    cancel: useWrite(() => centerTransferService.cancel(), [KEYS.transfers]),
    accept: useWrite((userId) => centerTransferService.accept(userId), PEOPLE_CHANGE),
  };
}
