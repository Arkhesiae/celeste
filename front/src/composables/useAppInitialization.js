import { Temporal } from 'temporal-polyfill';
import { useAuthStore } from '@/stores/authStore';
import { useUserStore } from '@/stores/userStore';
import { useCenterStore } from '@/stores/centerStore';
import { useTeamStore } from '@/stores/teamStore';
import { usePointStore } from '@/stores/pointStore';
import { useTicketStore } from '@/stores/ticketStore';
import { useShiftStore } from '@/stores/shiftStore';
import { useDemandStore } from '@/stores/demandStore';
import { useRotationStore } from '@/stores/rotationStore';
import { useInitializationStore } from '@/stores/initializationStore';
import { useDialogStore } from '@/stores/dialogStore';
import { useTheme } from 'vuetify';

export function useAppInitialization() {
  const authStore = useAuthStore();
  const userStore = useUserStore();
  const centerStore = useCenterStore();
  const theme = useTheme();
  const teamStore = useTeamStore();
  const pointStore = usePointStore();
  const ticketStore = useTicketStore();
  const shiftStore = useShiftStore();
  const demandStore = useDemandStore();
  const rotationStore = useRotationStore();
  const initializationStore = useInitializationStore();
  const dialogStore = useDialogStore();

  /** Un chargement qui peut manquer au démarrage : il est signalé, et l'application s'ouvre quand même */
  const logStartupError = (error) => console.error('Chargement ignoré au démarrage :', error);

  const initializeAuth = async () => {
    if (authStore.isAuthReady) return;
    await authStore.initializeAuth();
  };

  const initializeTheme = async () => {
    if (authStore.isLoggedIn) {
      if (authStore.userData.preferences.theme) {
        theme.change('darkTheme');
      } else {
        theme.change('lightTheme');
      }
    }
  };

  // Un compte sans centre (centre supprimé) n'a rien à charger : l'application est celle d'un centre. L'administrateur principal,
  // lui, les voit tous
  const lacksCenter = () => {
    const { centerId, isAdmin, adminType } = authStore.userData;
    return !centerId && !(isAdmin && adminType === 'master');
  };

  const initializeCenters = async () => {
    await centerStore.ensureCenters();
  };

  const initializeUserList = async () => {
    await userStore.fetchDirectory();
  };

  const initializeTeam = async () => {
    const { userId, centerId, isAdmin, adminType } = authStore.userData;

    if (!userId) {
      return;
    }

    if (isAdmin && adminType === 'master') {
      await teamStore.fetchAllTeams();
    }

    await Promise.all([
      // Sans équipe du jour, l'application reste utilisable : les stores lèvent désormais leurs erreurs, celles qu'on tolère au
      // démarrage le sont ici
      teamStore.fetchCurrentTeamOfUser(userId).catch(logStartupError),
      teamStore.fetchTeamOccurrencesOfUser(userId),
      teamStore.fetchCenterTeams(centerId),
    ]);
  };

  const initializeShiftsAndSubstitutions = async () => {
    if (!authStore.userData.userId) return;

    // Jours (YYYY-MM-DD) : du 1er du mois précédent au dernier jour du mois suivant
    const today = Temporal.Now.plainDateISO();
    const nextMonth = Temporal.PlainYearMonth.from(today).add({ months: 1 });
    const dates = {
      startDate: today.subtract({ months: 1 }).with({ day: 1 }).toString(),
      endDate: nextMonth.toPlainDate({ day: nextMonth.daysInMonth }).toString(),
    };
    await Promise.all([shiftStore.fetchShiftsWithSubstitutions(dates), demandStore.fetchUpcomingDemands()]);
  };

  const initializeRotations = async () => {
    if (!authStore.userData.centerId) return;

    await rotationStore.fetchRotations(authStore.userData.centerId).catch(logStartupError);
    await centerStore.fetchActiveRotationOfCenter(authStore.userData.centerId);
  };

  const initializePersonalData = async () => {
    await Promise.all([pointStore.fetchUserPoints(), pointStore.fetchTransactions()]).catch(logStartupError);
  };

  const initializeTickets = async () => {
    if (!authStore.userData.isAdmin) return;

    await ticketStore.fetchTickets().catch(logStartupError);
  };

  const initializeApp = async () => {
    try {
      await initializeAuth();

      // La session est fermée et la fenêtre dit pourquoi, comme pour un compte désactivé : les pages renvoient à la connexion
      if (authStore.isLoggedIn && lacksCenter()) {
        dialogStore.open('error', {
          errorTitle: 'Aucun centre',
          errorIcon: 'mdi-alert-circle-outline',
          errorMessage:
            "Votre compte n'est rattaché à aucun centre : vous ne pouvez pas utiliser Céleste pour le moment. Contactez l'administrateur principal pour qu'il vous en attribue un.",
          contactAdmin: true,
        });
        authStore.logOut();
        return;
      }

      const parallelTasks = [];

      if (authStore.isLoggedIn) {
        parallelTasks.push(
          initializeTheme(),
          initializeUserList(),
          initializeTeam(),
          initializeShiftsAndSubstitutions(),
          initializeRotations(),
          initializePersonalData(),
          initializeTickets(),
        );
      }

      await Promise.all(parallelTasks);
      // Prête seulement avec une session : sans compte rien n'est chargé, et elle peut finir pendant le chargement sans qu'une requête
      // échoue (des stores absorbent les erreurs). Sinon la connexion suivante sauterait l'écran de chargement
      if (authStore.isLoggedIn) initializationStore.setAppReady(true);
    } catch (error) {
      console.error("❌ Erreur lors de l'initialisation de l'application :", error);
      authStore.logOut();
      throw error;
    }
  };

  return {
    initializeApp,
    initializeCenters,
  };
}
