import { useQueryCache } from '@pinia/colada';
import { useAuthStore } from '@/stores/authStore';
import { useInitializationStore } from '@/stores/initializationStore';
import { useDialogStore } from '@/stores/dialogStore';
import { useTheme } from 'vuetify';
import { DARK_THEME_NAME, LIGHT_THEME_NAME } from '@/plugins/vuetify';
import { centersQuery } from '@/queries/centers';
import { rotationsQuery } from '@/queries/rotations';
import { directoryScope, userListQuery } from '@/queries/users';
import { centerTeamsQuery, currentTeamQuery } from '@/queries/teams';
import { defaultPeriod, shiftsQuery } from '@/queries/planning';
import { demandListQuery, demandPeriod } from '@/queries/demands';
import { balanceQuery, transactionsQuery } from '@/queries/points';
import { ticketsQuery } from '@/queries/tickets';

const PREFETCH_MAX_WAIT_MS = 5000;

export function useAppInitialization() {
  const authStore = useAuthStore();
  const theme = useTheme();
  const initializationStore = useInitializationStore();
  const dialogStore = useDialogStore();
  const queryCache = useQueryCache();

  const initializeAuth = async () => {
    if (authStore.isAuthReady) return;
    await authStore.initializeAuth();
  };

  const initializeTheme = () => {
    theme.change(authStore.userData.preferences.theme ? DARK_THEME_NAME : LIGHT_THEME_NAME);
  };

  // Un compte sans centre (centre supprimé) n'a rien à charger : l'application est celle d'un centre. L'administrateur principal,
  // lui, les voit tous
  const lacksCenter = () => {
    const { centerId, isAdmin, adminType } = authStore.userData;
    return !centerId && !(isAdmin && adminType === 'master');
  };

  /**
   * Lit d'avance ce que les premiers écrans montrent. Un échec n'empêche pas d'ouvrir l'application : l'écran qui a besoin de
   * la donnée la relit (un jeton refusé, lui, ferme la session dans `config/api.js`).
   */
  const prefetch = () => {
    const { userId, centerId, isAdmin } = authStore.userData;
    const queries = [
      centersQuery,
      userListQuery(directoryScope(authStore.userData)),
      currentTeamQuery(userId),
      centerTeamsQuery(centerId),
      rotationsQuery(centerId),
      shiftsQuery({ userId, ...defaultPeriod() }),
      demandListQuery({ userId, ...demandPeriod() }),
      balanceQuery(userId),
      transactionsQuery(userId),
      ...(isAdmin ? [ticketsQuery] : []),
    ];
    const reads = Promise.allSettled(
      queries.filter((query) => query.enabled !== false).map((query) => queryCache.refresh(queryCache.ensure(query))),
    );
    // Un serveur lent ne garde pas l'écran de chargement indéfiniment : passé ce délai les lectures continuent en arrière-plan et les
    // écrans qui en ont besoin les attendent eux-mêmes (état « en cours », pas « vide »)
    return Promise.race([reads, new Promise((resolve) => setTimeout(resolve, PREFETCH_MAX_WAIT_MS))]);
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

      if (authStore.isLoggedIn) {
        initializeTheme();
        await prefetch();
      }

      // Prête seulement avec une session : sans compte rien n'est chargé. Sinon la connexion suivante sauterait l'écran de
      // chargement
      if (authStore.isLoggedIn) initializationStore.setAppReady(true);
    } catch (error) {
      console.error("❌ Erreur lors de l'initialisation de l'application :", error);
      authStore.logOut();
      throw error;
    }
  };

  return { initializeApp };
}
