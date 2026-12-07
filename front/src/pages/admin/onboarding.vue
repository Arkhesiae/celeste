<template>
  <v-container>
    <MainTitle title="Parcours de découverte" :subtitle="subtitle" />

    <v-alert v-if="query.error.value" type="error" rounded="lg" class="mb-4">{{ query.error.value.message }}</v-alert>
    <v-progress-linear v-else-if="!statistics" indeterminate rounded class="mb-4" />

    <template v-else>
      <p class="text-body-small text-medium-emphasis mb-6">
        Comptes vérifiés et actifs. Une quête est comptée une fois constatée, à l’affichage de sa carte par la personne.
      </p>

      <section aria-labelledby="levels-title" class="mb-8">
        <h2 id="levels-title" class="text-title-medium font-weight-bold mb-3">Niveaux</h2>
        <!-- Sur grand écran : trois colonnes, donc deux rangées ; sinon une seule colonne -->
        <v-row tag="ul" class="stat-list pa-0 ma-0" role="list">
          <v-col v-for="level in levels" :key="level.number" tag="li" cols="12" lg="4">
            <div class="stat-box d-flex align-center ga-3 pa-4 h-100">
              <LevelMedal :metal="level.metal" :prismatic="level.prismatic" :size="52">{{ level.number }}</LevelMedal>
              <div class="flex-grow-1 min-width-0">
                <div class="text-body-medium font-weight-bold">{{ level.name }}</div>
                <div class="text-body-small text-medium-emphasis">
                  {{ METALS[level.metal].name }} · dès {{ level.from }} XP
                </div>
                <v-progress-linear
                  :model-value="share(level.reached)"
                  color="primary"
                  height="6"
                  rounded
                  class="my-2"
                  :aria-label="`${level.reached} sur ${statistics.users}`"
                />
                <div class="d-flex flex-wrap justify-space-between ga-x-2 text-body-small">
                  <span class="font-weight-bold">{{ level.reached }} l’ont atteint ({{ share(level.reached) }} %)</span>
                  <span class="text-medium-emphasis">{{ level.current }} à ce niveau</span>
                </div>
              </div>
            </div>
          </v-col>
        </v-row>
      </section>

      <v-row>
        <v-col v-for="chapter in chapters" :key="chapter.id" cols="12" >
          <section :aria-labelledby="`chapter-${chapter.id}`" class="d-flex flex-column h-100">
            <h2 :id="`chapter-${chapter.id}`" class="d-flex align-center ga-2 text-title-medium font-weight-bold mb-3">
              <v-icon :icon="chapter.icon" size="20" aria-hidden="true" />
              {{ chapter.title }}
            </h2>
            <ul class="stat-list stat-box pa-2 ma-0 flex-grow-1" role="list">
              <li v-for="quest in chapter.quests" :key="quest.id" class="d-flex align-center ga-3 pa-2">
                <v-icon :icon="quest.icon" size="22" color="primary" aria-hidden="true" />
                <div class="flex-grow-1 min-width-0">
                  <div class="d-flex justify-space-between ga-2 text-body-medium">
                    <span class="text-truncate" :title="quest.description">{{ quest.title }}</span>
                    <span class="font-weight-bold flex-shrink-0">{{ quest.count }} ({{ share(quest.count) }} %)</span>
                  </div>
                  <v-progress-linear
                    :model-value="share(quest.count)"
                    color="primary"
                    height="6"
                    rounded
                    class="my-1"
                    :aria-label="`${quest.count} sur ${statistics.users}`"
                  />
                  <div class="text-body-small text-medium-emphasis">
                    {{ quest.xp ? `${quest.xp} XP` : 'Hors badge, sans XP' }}
                  </div>
                </div>
              </li>
            </ul>
          </section>
        </v-col>
      </v-row>
    </template>
  </v-container>
</template>

<script setup>
import LevelMedal from '@/onboarding/LevelMedal.vue';
import { METALS } from '@/onboarding/metals';
import { useOnboardingStatistics } from '@/onboarding/queries';
import { CHAPTERS, LEVELS, levelOf, QUESTS } from '@/onboarding/quests';
import { useAuthStore } from '@/stores/authStore';

const authStore = useAuthStore();
const query = useOnboardingStatistics();
const statistics = computed(() => query.data.value ?? null);

const subtitle = computed(() => {
  const scope = authStore.userData.adminType === 'master' ? 'Tous les centres' : 'Mon centre';
  if (!statistics.value) return scope;
  const { users, badges } = statistics.value;
  return `${scope} · ${users} comptes · ${badges} badge${badges > 1 ? 's' : ''}`;
});

const share = (count) => (statistics.value?.users ? Math.round((count / statistics.value.users) * 100) : 0);

// Atteint : ce niveau ou au-delà. À ce niveau : celui où l'on en est
const levels = computed(() =>
  LEVELS.map((level, index) => {
    const counted = (keep) =>
      statistics.value.xp.filter(({ xp }) => keep(levelOf(xp).number)).reduce((sum, { count }) => sum + count, 0);
    const number = index + 1;
    return { ...level, number, reached: counted((n) => n >= number), current: counted((n) => n === number) };
  }),
);

const chapters = computed(() => {
  const served = new Map(statistics.value.quests.map((quest) => [quest.id, quest]));
  return CHAPTERS.map((chapter) => ({
    ...chapter,
    quests: chapter.quests
      .filter((id) => served.has(id) && QUESTS[id])
      .map((id) => ({ ...QUESTS[id], ...served.get(id) })),
  }));
});
</script>

<style scoped>
.stat-list {
  list-style: none;
}

.stat-box {
  border-radius: 20px;
  background: rgb(var(--v-theme-surfaceContainer));
}
</style>
