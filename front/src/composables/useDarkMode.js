import { useTheme } from 'vuetify';
import { DARK_THEME_NAME, LIGHT_THEME_NAME } from '@/plugins/vuetify';
import { useAuthStore } from '@/stores/authStore';

// Thème sombre ou clair : lire donne le thème courant, écrire change le thème et l'enregistre dans les préférences de l'utilisateur
export function useDarkMode() {
  const theme = useTheme();
  const authStore = useAuthStore();

  const isDark = computed({
    get: () => theme.global.current.value.dark,
    set: (dark) => {
      theme.change(dark ? DARK_THEME_NAME : LIGHT_THEME_NAME);
      authStore.updateUserPreferences({ theme: dark });
    },
  });

  return { isDark };
}
