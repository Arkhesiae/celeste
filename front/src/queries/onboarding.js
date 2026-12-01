// Ma progression dans le parcours de découverte (« XP », expérimental) : la carte du tableau de bord et mon badge.
import { computed } from 'vue';
import { useQuery } from '@pinia/colada';
import { onboardingService } from '@/services/onboardingService';
import { useAuthStore } from '@/stores/authStore';
import { KEYS } from '@/queries/shared';

/** `progress` : `null` tant qu'elle n'est pas lue, ou si elle ne peut pas l'être */
export function useOnboarding() {
  const authStore = useAuthStore();
  const query = useQuery(() => {
    const userId = authStore.userData.userId;
    return {
      key: [...KEYS.onboarding, userId ?? ''],
      query: () => onboardingService.getMyProgress(),
      enabled: !!userId,
      // Le téléphone et l'avatar changent sans `useWrite`, qui la périmerait : relue à chaque affichage
      staleTime: 0,
    };
  });
  const progress = computed(() => query.data.value ?? null);
  return { ...query, progress, hasBadge: computed(() => !!progress.value?.completedAt) };
}
