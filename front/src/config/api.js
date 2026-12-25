/**
 * Configuration de l'API
 */
import { useAuthStore } from '@/stores/authStore';
import { useDialogStore } from '@/stores/dialogStore';
import router from '@/router';
import { authService } from '@/services/authService';

export const API_URL = import.meta.env.VITE_API_URL;

// File d'attente pour les requêtes en attente de refresh token
let refreshPromise = null;

/**
 * Fetch API avec retry automatique après refresh token
 * @param {string} url
 * @param {RequestInit} options
 */
export const apiFetch = async (url, options = {}) => {
  const response = await doFetch(url, options);
  return handleResponse(response, () => doFetch(url, options), options.allowRetry ?? true);
};

/**
 * Fetch brut avec headers d'authentification
 * @param {string} url
 * @param {RequestInit} options
 * @returns {Promise<Response>}
 */
const doFetch = (url, options = {}) => {
  return fetch(`${API_URL}${url}`, {
    ...options,
    headers: getAuthHeaders(options.body),
  });
};

/**
 * Gère les réponses API avec distinction des conflits métier (409)
 * @param {Response} response
 * @returns {Promise<any>}
 */
export const handleResponse = async (response, retryFn, retry = true) => {
  const data = await response.json().catch(() => ({})); // évite crash si pas de JSON

  // Cas particulier : conflit métier → ne pas throw, mais retourner proprement
  if (response.status === 409) {
    return {
      ...data,
      needsApproval: true,
      ok: false, // explicite mais non bloquant
    };
  }

  if (response.status === 401 && data.code === 'INVALID_ACCESS_TOKEN' && retryFn && retry) {
    console.warn('==> 401 Unauthorized, retrying...');
    return handle401(retryFn);
  }

  if (response.status === 403 && data.code === 'ACCOUNT_INACTIVE') {
    handleInactiveAccount(data.message);
  }

  // Cas d’erreur classique
  if (!response.ok) {
    console.error('API Error:', data);
    const customError = new Error(data.message || data.error || 'Une erreur est survenue');
    customError.status = response.status;
    customError.code = data.code; // code métier éventuel (ex. CYCLE_POSITION_TAKEN)
    throw customError;
  }

  // Succès normal
  return data;
};

/**
 * Compte désactivé (à la connexion, à la reprise d'une session ou en cours de session) : la fenêtre le dit, et une session
 * ouverte est fermée. Plusieurs requêtes refusées en même temps n'ont qu'un effet : `logOut` repasse tout de suite
 * `isLoggedIn` à faux. L'erreur est ensuite levée comme toute autre.
 * @param {string} message
 */
const handleInactiveAccount = (message) => {
  useDialogStore().open('error', {
    errorTitle: 'Compte désactivé',
    errorIcon: 'mdi-account-off-outline',
    errorMessage: message,
    contactAdmin: true,
  });

  const authStore = useAuthStore();
  if (authStore.isLoggedIn) {
    authStore.logOut();
    router.push('/login');
  }
};

/**
 * Gère les erreurs 401 avec rafraîchissement du token
 * @param {Function} retryFn
 */
const handle401 = async (retryFn) => {
  const authStore = useAuthStore();

  if (!refreshPromise) {
    refreshPromise = refreshToken(authStore);
  }

  await refreshPromise;

  const response = await retryFn();
  return handleResponse(response, retryFn, false);
};

const refreshToken = async (authStore) => {
  try {
    const data = await authService.refreshToken();
    authStore.setAccessToken(data.accessToken);
  } catch {
    authStore.clearAuth();
    router.push('/login');
    throw new Error('SESSION_EXPIRED');
  } finally {
    refreshPromise = null;
  }
};

/**
 * Fonction utilitaire pour obtenir les headers d'authentification
 * @param {BodyInit} [body] - Corps de la requête : pour un `FormData` (envoi de fichier), le navigateur écrit lui-même le type
 * @returns {Object} Les headers d'authentification
 */
export const getAuthHeaders = (body) => {
  const authStore = useAuthStore();
  return {
    Authorization: `Bearer ${authStore.accessToken}`,
    ...(body instanceof FormData ? {} : { 'Content-Type': 'application/json' }),
  };
};
