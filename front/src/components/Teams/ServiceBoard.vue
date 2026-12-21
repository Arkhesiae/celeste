<template>
  <div class="board">
    <!-- Jour affiché, navigation et filtre -->
    <div class="board-nav">
      <v-btn icon="mdi-chevron-left" variant="text" aria-label="Jour précédent" @click="shiftDay(-1)" />
      <span class="text-title-medium board-day" aria-live="polite">{{ fullDay(day) }}</span>
      <v-btn icon="mdi-chevron-right" variant="text" aria-label="Jour suivant" @click="shiftDay(1)" />
      <v-btn variant="tonal" rounded="xl" size="small" class="ml-auto" :disabled="day === today" @click="goToToday"
        >Aujourd'hui</v-btn
      >
    </div>

    <FilterChipGroup v-model="filter" :filters="filters" class="mb-4" />

    <v-progress-linear v-if="loading" indeterminate color="primary" />
    <v-alert v-if="errorMessage" type="error" class="mb-4">{{ errorMessage }}</v-alert>

    <div v-if="visibleTeams.length" class="board-grid">
      <section
        v-for="block in visibleTeams"
        :key="block.team._id"
        class="tile tile--static board-team"
        :aria-label="`Équipe ${block.team.name}`"
      >
        <!-- L'équipe d'abord, avec la vacation que le tour de service lui donne ce jour-là -->
        <header class="board-team__title">
          <h3 class="text-title-small">Équipe {{ block.team.name }}</h3>
          <v-chip v-if="block.shift" rounded="lg" size="small" color="primary" variant="flat">
            {{ block.shift.name }}
          </v-chip>
        </header>

        <ul class="board-members" role="list">
          <li
            v-for="member in block.members"
            :key="member.userId"
            class="tile tile--static board-member"
            :class="[dayKindClass(member.isVic ? 'vic' : 'work'), dayPresenceClasses(member.presence)]"
          >
            <UserAvatar :user="member" :size="32" :letter-count="2" />

            <div class="d-flex flex-column min-width-0 flex-grow-1 ga-1">
              <div class="d-flex align-baseline ga-2">
                <span
                  class="text-body-medium font-weight-medium text-truncate"
                  :class="{ 'board-replaced': member.isReplaced }"
                >
                  {{ member.name }} <span class="text-uppercase">{{ member.lastName }}</span>
                  <span v-if="member.isRenfort" class="text-body-small text-medium-emphasis">· renfort</span>
                </span>
              </div>
              <div class="d-flex flex-wrap ga-1">
                <v-chip
                  v-if="member.shiftName && member.shiftName !== block.shift?.name"
                  rounded="lg"
                  size="x-small"
                  variant="tonal"
                  prepend-icon="mdi-clock-outline"
                >
                  {{ member.shiftName }}
                </v-chip>
                <v-chip v-if="member.isVic" rounded="lg" size="x-small" color="secondary" variant="flat">VIC</v-chip>
                <v-chip v-else-if="variationLabel(member)" rounded="lg" size="x-small" variant="tonal" color="primary">
                  {{ variationLabel(member) }}
                </v-chip>
                <v-chip v-if="member.entryType" rounded="lg" size="x-small" variant="tonal">{{
                  entryLabel(member.entryType)
                }}</v-chip>
                <v-chip
                  v-if="member.isReplaced"
                  rounded="lg"
                  size="x-small"
                  color="error"
                  variant="tonal"
                  prepend-icon="mdi-account-arrow-right-outline"
                >
                  Remplacé<template v-if="member.counterpart"> par {{ member.counterpart.name }}</template>
                </v-chip>
                <v-chip
                  v-else-if="member.counterpart"
                  rounded="lg"
                  size="x-small"
                  color="tertiary"
                  variant="tonal"
                  :prepend-icon="member.counterpart.isSwitch ? 'mdi-swap-horizontal' : 'mdi-account-arrow-left-outline'"
                >
                  {{ member.counterpart.isSwitch ? 'Permute avec' : 'Remplace' }} {{ member.counterpart.name }}
                </v-chip>
                <v-chip
                  v-if="member.hasConcurrentShifts"
                  rounded="lg"
                  size="x-small"
                  color="error"
                  variant="flat"
                  prepend-icon="mdi-alert"
                >
                  Deux vacations
                </v-chip>
              </div>
            </div>
          </li>
        </ul>
      </section>
    </div>

    <div v-else-if="!loading && !errorMessage && board" class="d-flex flex-column align-center ga-4 py-8">
      <UndrawTeamwork class="art-illustration art-illustration--static" style="width: 240px" />
      <span class="text-medium-emphasis text-title-small">
        {{ filter === 'vic' ? 'Personne en VIC ce jour-là' : 'Personne ne travaille ce jour-là' }}
      </span>
    </div>
  </div>
</template>

<script setup>
import { Temporal } from 'temporal-polyfill';
import { useServiceBoard } from '@/queries/teams';
import { useCenters } from '@/queries/centers';
import { useDayFormat } from '@/composables/useDayFormat.js';
import { entryTypes } from '@/utils/entryIcons';
import { dayKindClass, dayPresenceClasses } from '@/utils/dayStyle';

// Tableau de service : qui travaille un jour, par équipe puis par agent (`GET /team/center/:centerId/service-board`). Le filtre « VIC »
// ne garde que les agents en VIC, et les équipes qui en ont.
const props = defineProps({
  centerId: { type: String, required: true },
});

const { fullDay } = useDayFormat();
const { timeZoneOf, refresh: refreshCenters } = useCenters();

const today = ref(Temporal.Now.plainDateISO(timeZoneOf(props.centerId)).toString());
const day = ref(today.value);

const shiftDay = (days) => {
  day.value = Temporal.PlainDate.from(day.value).add({ days }).toString();
};
const goToToday = () => {
  today.value = Temporal.Now.plainDateISO(timeZoneOf(props.centerId)).toString();
  day.value = today.value;
};

// Le fuseau du centre n'est connu qu'une fois les centres lus : le jour courant en dépend
onMounted(async () => {
  const before = today.value;
  await refreshCenters();
  const now = Temporal.Now.plainDateISO(timeZoneOf(props.centerId)).toString();
  today.value = now;
  if (day.value === before) day.value = now;
});

const { board, loading, error } = useServiceBoard(
  () => props.centerId,
  () => day.value,
);
const errorMessage = computed(() => (error.value ? error.value.message || 'Erreur lors du chargement du tableau' : ''));

const filter = ref('all');
const vicCount = computed(() =>
  (board.value?.teams ?? []).reduce((total, block) => total + block.members.filter((member) => member.isVic).length, 0),
);
const filters = computed(() => [
  { value: 'all', label: 'Tous' },
  { value: 'vic', label: 'VIC uniquement', count: vicCount.value },
]);

const visibleTeams = computed(() => {
  const teams = board.value?.teams ?? [];
  if (filter.value !== 'vic') return teams;
  return teams
    .map((block) => ({ ...block, members: block.members.filter((member) => member.isVic) }))
    .filter((block) => block.members.length);
});

// `vic` a sa pastille ; `pres` (présence confirmée) et `disp` ne sont pas des variations
const variationLabel = (member) => (['pres', 'disp', 'vic'].includes(member.variation) ? '' : member.variation);
const entryLabel = (type) => entryTypes.find((entry) => entry.key === type)?.label ?? type;
</script>

<style scoped>
/* Jour affiché : flèches et date sur une même ligne, « Aujourd'hui » poussé à droite */
.board-nav {
  display: flex;
  align-items: center;
  gap: 4px;
  margin-bottom: 16px;
}

.board-day {
  min-width: 0;
  line-height: 1;
  text-transform: capitalize;
}

/* Titre d'une équipe : le nom et la pastille de sa vacation sont centrés sur la même ligne */
.board-team__title {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 24px;
}

.board-team__title h3 {
  margin: 0;
  line-height: 1;
}

/* Les équipes se rangent en grille : trois par ligne au moins dès que la place le permet, une de plus au large */
.board {
  container-type: inline-size;
}

.board-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 12px;
  align-items: start;
}

@container (min-width: 480px) {
  .board-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@container (min-width: 700px) {
  .board-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

@container (min-width: 1000px) {
  .board-grid {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
}

.board-team {
  --tile-bg: rgb(var(--v-theme-surfaceContainerLow));
  --tile-radius: 20px;
  align-items: stretch;
  gap: 8px;
  min-height: 0;
  min-width: 0;
  padding: 12px;
}

.board-members {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.board-member {
  /* La teinte vient du code couleur des jours (styles/day.css) : primaire pour une vacation, secondaire pour un agent en VIC */
  --tile-radius: 12px;
  flex-direction: row;
  align-items: center;
  gap: 8px;
  min-height: 0;
  padding: 6px 10px;
}

.board-replaced {
  text-decoration: line-through;
  opacity: 0.7;
}
</style>
