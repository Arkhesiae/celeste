<template>
  <!-- Les chiffres du centre de l'utilisateur (`GET /api/stat/center/:centerId`). Rien ne s'affiche tant que le serveur n'a pas répondu, ni
       s'il échoue : le tableau de bord n'en a pas besoin. -->
  <section v-if="stats" class="center-stats" :aria-labelledby="titleId">
    <div class="d-flex align-center justify-space-between ga-4 mb-4">
      <div class="d-flex flex-column min-width-0">
        <h2 :id="titleId" class="text-title-large font-weight-medium ma-0">Le centre en chiffres</h2>
        <span class="text-body-small text-medium-emphasis">{{ subtitle }}</span>
      </div>
      <UndrawStatistics class="art-illustration art-illustration--static flex-none" style="width: 130px" />
    </div>

    <div class="center-stats__grid">
      <ReplacementsHeroCard :totals="stats.totals" :mine="stats.mine" />
      <SuccessRateCard :totals="stats.totals" />
      <TopReplacersCard class="center-stats__wide" :replacers="stats.topReplacers" :mine="stats.mine" />
      <MonthlyActivityCard class="center-stats__wide" :months="stats.months" />
      <BusiestDaysCard :weekdays="stats.weekdays" :top-shift="stats.topShift" />
      <PointsAverageCard v-if="stats.points" :points="stats.points" :mine="stats.mine.points" />
    </div>
  </section>
</template>

<script setup>
import { storeToRefs } from 'pinia';
import { useId } from 'vue';
import { useAuthStore } from '@/stores/authStore.js';
import { useStatStore } from '@/stores/statStore.js';

const authStore = useAuthStore();
const statStore = useStatStore();
const titleId = useId();

const { centerStats: stats } = storeToRefs(statStore);

const plural = (count, word) => `${count} ${word}${count > 1 ? 's' : ''}`;

const subtitle = computed(() => {
  const { members, teams } = stats.value.center;
  return `12 derniers mois · ${plural(members, 'membre')} · ${plural(teams, 'équipe')}`;
});

// Le master sans centre n'a pas de chiffres à montrer
watch(
  () => authStore.userData.centerId,
  (centerId) => {
    if (centerId) statStore.fetchCenterStats(centerId);
  },
  { immediate: true },
);
</script>

<style scoped>
/* La section vit dans la colonne principale, dont la largeur ne suit pas celle de l'écran : la grille se règle sur sa propre largeur */
.center-stats {
  width: 100%;
  container-type: inline-size;
}

.center-stats__grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 12px;
}

@container (min-width: 520px) {
  .center-stats__grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .center-stats__wide {
    grid-column: 1 / -1;
  }
}
</style>
