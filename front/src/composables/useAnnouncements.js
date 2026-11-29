import { reactive, ref } from 'vue';
import { emailService } from '@/services/emailService.js';
import { useSnackbarStore } from '@/stores/snackbarStore';

/**
 * L'envoi des annonces et leur historique, pour la page « Annonces » de l'administration. C'était un store Pinia ; une seule page
 * s'en servait, et rien n'a à survivre à sa fermeture : un composable suffit (son état disparaît avec la page, fin de session comprise).
 */
export function useAnnouncements() {
  const snackbarStore = useSnackbarStore();

  const userCount = ref(0);
  const emailHistory = ref([]);
  const loading = ref(false);
  const sending = ref(false);
  const lastSentCount = ref(0);
  const lastFailedCount = ref(0);

  const fetchUserCount = async () => {
    const data = await emailService.getUserCount();
    userCount.value = data.count || data;
  };

  const fetchEmailHistory = async () => {
    loading.value = true;
    try {
      const data = await emailService.getHistory();
      emailHistory.value = data.history || data;
    } finally {
      loading.value = false;
    }
  };

  /** Au chargement de la page : un échec laisse les chiffres vides */
  const load = () =>
    Promise.all([fetchUserCount(), fetchEmailHistory()]).catch((error) =>
      console.error('Erreur lors du chargement des annonces :', error),
    );

  const sendAnnouncement = async (announcementData) => {
    sending.value = true;
    try {
      const data = await emailService.sendAnnouncement(announcementData);
      if (data.results) {
        lastSentCount.value = data.results.sent;
        lastFailedCount.value = data.results.failed;
      }
      emailHistory.value.unshift({
        templateType: announcementData.templateType,
        title: announcementData.title,
        message: announcementData.message,
        sentAt: new Date(),
        results: data.results,
        testMode: announcementData.testMode,
      });
      snackbarStore.showNotification(
        announcementData.testMode
          ? 'Email de test envoyé avec succès'
          : `Annonce envoyée à ${data.results.sent} utilisateurs`,
        'success',
        'mdi-email-check',
      );
      return data;
    } finally {
      sending.value = false;
    }
  };

  return reactive({
    userCount,
    emailHistory,
    loading,
    sending,
    lastSentCount,
    lastFailedCount,
    load,
    sendAnnouncement,
  });
}
