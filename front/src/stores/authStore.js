// Modification (2026-11-29) : des préférences que le serveur refuse sont annulées à l'écran (elles restaient affichées comme
// enregistrées) ; `setUser`, utilisé seulement ici, n'est plus exposé.
import { defineStore, acceptHMRUpdate } from 'pinia';
import { computed, ref } from 'vue';
import { authService } from '@/services/authService';
import { userService } from '@/services/userService';
import { emptyAllStores } from '@/utils/emptyAllStores';
import { useInitializationStore } from '@/stores/initializationStore';

/**
 * Store Pinia pour gérer l'état de l'authentification.
 */
export const useAuthStore = defineStore('auth', () => {
  const userData = ref({});
  const accessToken = ref();
  const isLoggedIn = ref(false);
  const isAuthReady = ref(false);
  /** L'administrateur principal : il voit et gère tous les centres (un administrateur local, seulement le sien) */
  const isMaster = computed(() => Boolean(userData.value.isAdmin) && userData.value.adminType === 'master');
  const initializationStore = useInitializationStore();

  /**
   * Définit les données de l'utilisateur.
   * @param {Object} data - Les données de l'utilisateur.
   */
  const setUser = (data) => {
    userData.value = data.userData;
    accessToken.value = data.accessToken;
  };

  const setAccessToken = (newAccessToken) => {
    accessToken.value = newAccessToken;
  };

  /**
   * Fin de session côté application, quelle qu'en soit la raison (déconnexion, jeton de rafraîchissement refusé en cours de route) :
   * plus de compte, plus de données du compte, et la prochaine connexion les recharge.
   */
  const clearAuth = () => {
    userData.value = {};
    accessToken.value = '';
    isLoggedIn.value = false;
    emptyAllStores();
    initializationStore.setAppReady(false);
  };

  // La reprise de session en cours, s'il y en a une
  let authRequest = null;

  const resumeSession = async () => {
    try {
      const data = await authService.refreshToken();
      setUser(data);
      isLoggedIn.value = true;
    } catch (err) {
      console.error("Erreur d'initialisation de l'authentification:", err.message);
      logOut();
    } finally {
      isAuthReady.value = true;
      authRequest = null;
    }
  };

  /**
   * Initialise l'authentification. Un appel fait pendant la reprise de session attend son résultat : sans lui, il lirait un
   * utilisateur déconnecté.
   */
  const initializeAuth = async () => {
    if (isAuthReady.value) return;
    authRequest ??= resumeSession();
    await authRequest;
  };

  /**
   * Connecte un utilisateur.
   * @param {Object} credentials - Les identifiants de l'utilisateur (email, password).
   */
  const logIn = async (credentials) => {
    try {
      const result = await authService.login(credentials);
      setUser(result);
      isLoggedIn.value = true;
    } catch (err) {
      console.error('Erreur lors de la connexion:', err.message);
      throw err;
    }
  };

  /**
   * Déconnecte l'utilisateur.
   */
  const logOut = async () => {
    clearAuth();

    try {
      await authService.logout();
    } catch (err) {
      // Logout API may fail if already logged out — local state is already cleared
      console.error('Erreur lors de la déconnexion:', err.message);
    }
  };

  /**
   * Met à jour les préférences utilisateur.
   * @param {Object} preferences - Les nouvelles préférences.
   */
  const updateUserPreferences = async (preferences) => {
    if (!isLoggedIn.value) return;

    const previousPreferences = userData.value.preferences;
    try {
      const userId = userData.value.userId;
      const updatedPreferences = { ...previousPreferences, ...preferences };
      // L'écran change tout de suite ; un refus du serveur rétablit les préférences précédentes
      userData.value.preferences = updatedPreferences;
      await userService.updateUserPreferences(userId, updatedPreferences);
    } catch (error) {
      userData.value.preferences = previousPreferences;
      console.error('Erreur lors de la mise à jour des préférences:', error);
      throw error;
    }
  };

  /**
   * Met à jour l'avatar de l'utilisateur.
   * @param {FormData} formData - Les données du formulaire contenant l'avatar.
   */
  const updateAvatar = async (formData) => {
    if (!isLoggedIn.value) return;

    try {
      const userId = userData.value.userId;
      const data = await userService.updateAvatar(userId, formData);
      userData.value.avatar = data.avatar;
    } catch (err) {
      console.error("Erreur lors de la mise à jour de l'avatar:", err.message);
      throw err;
    }
  };

  return {
    userData,
    accessToken,
    isLoggedIn,
    isAuthReady,
    isMaster,
    initializeAuth,
    clearAuth,
    setAccessToken,
    logIn,
    logOut,
    updateUserPreferences,
    updateAvatar,
  };
});

if (import.meta.hot) import.meta.hot.accept(acceptHMRUpdate(useAuthStore, import.meta.hot));
