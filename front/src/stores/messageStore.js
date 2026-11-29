// Modification (2026-11-29) : `createMessage` appelait une classe `Message` qui n'existait pas ; il envoie maintenant les données
// reçues. La fin de session vide la liste. La fonction « messages » elle-même reste à moitié branchée (problème connu #137, laissé
// de côté sur décision du propriétaire).
import { defineStore, acceptHMRUpdate } from 'pinia';
import { computed, ref } from 'vue';
import { messageService } from '@/services/messageService';

export const useMessageStore = defineStore('message', () => {
  // État
  const messages = ref([]);
  const loading = ref(false);
  const error = ref(null);

  // Getters
  const unreadCount = computed(() => messages.value.filter((msg) => !msg.isRead).length);

  const sortedMessages = computed(() =>
    [...messages.value].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)),
  );

  // Actions
  async function fetchMessages() {
    loading.value = true;
    try {
      messages.value = await messageService.fetchMessages();
      error.value = null;
    } catch (err) {
      error.value = err.message;
    } finally {
      loading.value = false;
    }
  }

  async function createMessage(messageData) {
    const createdMessage = await messageService.createMessage(messageData);
    messages.value.unshift(createdMessage);
    return createdMessage;
  }

  async function markAsRead(messageId) {
    await messageService.markAsRead(messageId);
    await fetchMessages();
  }

  async function deleteMessage(messageId) {
    await messageService.deleteMessage(messageId);
    await fetchMessages();
  }

  // Fin de session
  function clearAccountData() {
    messages.value = [];
    loading.value = false;
    error.value = null;
  }

  return {
    messages,
    loading,
    error,
    unreadCount,
    sortedMessages,
    fetchMessages,
    createMessage,
    markAsRead,
    deleteMessage,
    clearAccountData,
  };
});

if (import.meta.hot) import.meta.hot.accept(acceptHMRUpdate(useMessageStore, import.meta.hot));
