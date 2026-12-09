// Les entrées de navigation, écrites une fois pour le rail du bureau (DesktopNavigationDrawer2), la barre du bas (BottomNavigation) et le
// tiroir mobile (MobileNavigationDrawer) : mêmes titres, icônes, badges et règles d'activation partout.
import { useAuthStore } from '@/stores/authStore.js';
import { useDemands } from '@/queries/demands';
import { useAssistanceStore } from '@/stores/assistanceStore.js';
import { tabTarget } from '@/router/tabMemory.js';
import { parametersPath } from '@/utils/profilePaths.js';

export const useNavigationItems = () => {
  const { availableSubstitutions, availableSwitches, otherDemands } = useDemands();
  const authStore = useAuthStore();
  const assistance = useAssistanceStore();
  const route = useRoute();

  const isMaster = computed(() => authStore.userData.adminType === 'master');
  const centerId = computed(() => authStore.userData.centerId);

  const demandsCount = computed(
    () => availableSubstitutions.value.length + availableSwitches.value.length + otherDemands.value.length,
  );

  // L'adresse d'un onglet : la page où on l'a laissé (router/tabMemory.js) ; `isActive` : l'entrée est-elle celle de la page affichée
  const withState = (item) => ({
    ...item,
    to: item.tab ? tabTarget(item.tab, item.path) : item.path,
    isActive: item.match ? item.match(route.path) : route.path === item.path,
  });

  // L'accueil : un bouton à part (le logo) sur le rail, un onglet dans la barre du bas
  const homeItem = computed(() =>
    withState({
      path: '/dashboard',
      tab: 'dashboard',
      title: 'Accueil',
      iconActive: 'mdi-home',
      iconInactive: 'mdi-home-outline',
    }),
  );

  // `show: false` retire l'entrée. « Mon centre » dépend du centre : un administrateur principal sans centre choisit d'abord un centre
  // (« Centres »). `match` remplace la comparaison de l'adresse pour savoir si l'entrée est active.
  const mainItems = computed(() =>
    [
      {
        path: '/demand-page/demands',
        tab: 'demands',
        title: 'Demandes',
        iconActive: 'mdi-account-arrow-left',
        iconInactive: 'mdi-account-arrow-left-outline',
        badgeCount: demandsCount.value,
      },
      {
        path: '/planning/calendar',
        tab: 'planning',
        title: 'Planning',
        iconActive: 'mdi-calendar',
        iconInactive: 'mdi-calendar-outline',
        // Calendrier et grille de l'équipe sont deux vues d'un même planning (voir PlanningSwitch.vue)
        match: (path) => path.startsWith('/planning'),
      },
      {
        path: `/center/${centerId.value}/teams`,
        tab: 'center',
        match: (path) => path.startsWith('/center/'),
        title: 'Mon centre',
        iconActive: 'mdi-airport',
        iconInactive: 'mdi-airport',
        show: !isMaster.value && !!centerId.value,
      },
      {
        path: '/center/centers',
        tab: 'center',
        match: (path) => path.startsWith('/center/'),
        title: 'Centres',
        iconActive: 'mdi-home-city',
        iconInactive: 'mdi-home-city-outline',
        show: isMaster.value,
      },
    ]
      .filter((item) => item.show !== false)
      .map(withState),
  );

  // Le reste : bas du rail, tiroir mobile
  const secondaryItems = computed(() =>
    [
      {
        path: '/information',
        title: 'Infos',
        iconActive: 'mdi-information',
        iconInactive: 'mdi-information-outline',
        match: (path) => path.startsWith('/information'),
      },
      {
        // Une fenêtre, pas une page
        action: () => assistance.open(),
        title: 'Assistance',
        iconActive: 'mdi-help-circle',
        iconInactive: 'mdi-help-circle-outline',
        match: () => false,
      },
      {
        path: parametersPath(authStore.userData.userId),
        title: 'Paramètres',
        iconActive: 'mdi-cog',
        iconInactive: 'mdi-cog-outline',
      },
    ].map(withState),
  );

  return { homeItem, mainItems, secondaryItems };
};
