<template>
  <!-- Les chiffres de l'utilisateur (`GET /api/stat/me`), sur le modèle de ceux du centre du tableau de bord. Rien ne s'affiche tant que
       le serveur n'a pas répondu, ni s'il échoue : le profil n'en a pas besoin. -->
  <section v-if="stats" class="my-stats" :aria-labelledby="titleId">
    <div class="d-flex align-center justify-space-between ga-4 mb-4">
      <div class="d-flex flex-column min-width-0">
        <h2 :id="titleId" class="text-title-large font-weight-medium ma-0">Mes chiffres</h2>
        <span class="text-body-small text-medium-emphasis">12 derniers mois</span>
      </div>
      <UndrawStatistics class="art-illustration art-illustration--static flex-none" style="width: 130px" />
    </div>

    <div class="my-stats__grid">
      <ReplacementsHeroCard :totals="stats.done" label="Remplacements que vous avez faits">
        <template #footer>
          <span>{{ rankText }}</span>
        </template>
      </ReplacementsHeroCard>
      <SuccessRateCard :totals="stats.asked" />
      <BusiestDaysCard
        label="Vos demandes par jour de semaine"
        :weekdays="stats.weekdays"
        :top-shift="stats.topShift"
      />
      <MonthlyActivityCard class="my-stats__wide" :months="stats.months" />
      <PointsFlowCard :points="stats.points" />
    </div>
  </section>
</template>

<script setup>
import { useMyStats } from '@/queries/stats';

const titleId = useId();
const { myStats: stats } = useMyStats();

const rankText = computed(() => {
  const { position, replacers } = stats.value.rank;
  return position
    ? `${position === 1 ? '1er' : `${position}e`} des ${replacers} repreneurs du centre`
    : 'Pas encore de remplacement dans le centre';
});
</script>

<style scoped>
/* La largeur de la section ne suit pas celle de l'écran : la grille se règle sur sa propre largeur */
.my-stats {
  width: 100%;
  container-type: inline-size;
}

.my-stats__grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 12px;
}

@container (min-width: 520px) {
  .my-stats__grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@container (min-width: 900px) {
  .my-stats__grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }

  .my-stats__wide {
    grid-column: span 2;
  }
}
</style>
