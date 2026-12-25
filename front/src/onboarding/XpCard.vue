<template>
  <!-- Parcours de découverte (expérimental), en haut du tableau de bord : niveau, barre d'XP et une carte de quêtes. Un complément pour
       prendre le site en main : il se replie, et rien d'autre n'en dépend -->
  <section
    v-if="level"
    class="xp-card"
    :class="{ 'xp-card--legend': hasBadge }"
    :style="metalVars(level.metal)"
    :aria-labelledby="titleId"
  >
    <!-- En-tête : niveau, XP et barre de progression -->
    <div class="d-flex align-center ga-3">
      <ShapeBurst v-if="hasBadge" trigger="continuous" :count="8" :size="12" :distance="18">
        <LevelMedal :metal="level.metal" :prismatic="level.prismatic">
          <v-icon icon="mdi-trophy" size="24" />
        </LevelMedal>
      </ShapeBurst>
      <LevelMedal v-else :metal="level.metal" :prismatic="level.prismatic">{{ level.number }}</LevelMedal>

      <div class="flex-grow-1 min-width-0">
        <div class="d-flex align-center flex-wrap ga-2">
          <h2 :id="titleId" class="d-flex align-center ga-1 text-title-medium font-weight-bold">
            <v-icon :icon="level.icon" color="primary" size="20" aria-hidden="true" />
            Niveau {{ level.number }} · {{ level.name }}
            <span class="d-sr-only">(médaille : {{ METALS[level.metal].name }})</span>
          </h2>
          <v-chip size="x-small" rounded="lg" variant="tonal" prepend-icon="mdi-flask-outline">Expérimental</v-chip>
        </div>

        <!-- La barre est celle du niveau en cours : elle repart de zéro à chaque niveau ; le total est écrit à côté -->
        <v-progress-linear
          :model-value="levelBar.ratio"
          height="10"
          rounded
          rounded-bar
          class="xp-bar my-2"
          :style="metalVars(level.metal)"
          :aria-label="levelBar.label"
        />

        <div class="d-flex flex-wrap justify-space-between ga-x-2 text-body-small">
          <span class="d-flex align-center ga-1 font-weight-bold flex-shrink-0">
            <v-icon icon="mdi-lightning-bolt" size="14" color="primary" aria-hidden="true" />
            {{ levelBar.text }}
          </span>
          <span class="text-medium-emphasis">Total : {{ progress.xp }} / {{ progress.maxXp }} XP</span>
        </div>
      </div>

      <v-btn
        :icon="open ? 'mdi-chevron-up' : 'mdi-chevron-down'"
        variant="text"
        size="small"
        class="align-self-start"
        :aria-expanded="open"
        :aria-controls="bodyId"
        :aria-label="open ? 'Replier le parcours' : 'Déplier le parcours'"
        @click="toggle"
      />
    </div>

    <v-expand-transition>
      <div v-show="open" :id="bodyId">
        <div v-if="hasBadge" class="d-flex align-center ga-3 mt-4">
          <v-icon icon="mdi-party-popper" color="primary" size="28" aria-hidden="true" />
          <div class="text-body-medium">
            <div class="d-flex align-center flex-wrap ga-2 font-weight-bold">Badge débloqué <XpBadge earned /></div>
            <div class="text-medium-emphasis">
              Toutes les quêtes sont accomplies. Ce badge s’affiche à côté de votre nom.
            </div>
          </div>
        </div>

        <!-- La carte des quêtes : une étape par quête, à faire dans l'ordre voulu -->
        <div class="d-flex align-center ga-2 mt-4 mb-1 text-body-small text-uppercase text-medium-emphasis">
          <v-icon icon="mdi-map-marker-path" size="16" aria-hidden="true" />
          <span>Quêtes {{ doneCount }} / {{ counted.length }}</span>
        </div>

        <v-chip-group v-model="shownChapterId" mandatory column class="mb-1" aria-label="Chapitres">
          <v-chip
            v-for="chapter in chapters"
            :key="chapter.id"
            :value="chapter.id"
            :prepend-icon="chapter.complete ? 'mdi-check-decagram' : chapter.icon"
            :color="chapter.id === shownChapterId ? 'primary' : undefined"
            :variant="chapter.id === shownChapterId ? 'flat' : 'tonal'"
            size="small"
            rounded="lg"
          >
            {{ chapter.title }} {{ chapter.done }}/{{ chapter.quests.length }}
            <span v-if="chapter.fresh" class="dot dot--error ml-2" />
          </v-chip>
        </v-chip-group>

        <ul class="quest-map ga-2 pa-0 ma-0">
          <li v-for="quest in shownChapter?.quests" :key="quest.id" class="d-flex min-width-0">
            <button
              type="button"
              class="tile quest-tile w-100"
              :class="{ 'quest-tile--done': quest.done }"
              :aria-pressed="quest.id === selected?.id"
              :aria-label="`${quest.title}, ${quest.xp ? `${quest.xp} XP` : 'sans XP'}, ${quest.done ? 'accomplie' : 'à faire'}`"
              :title="quest.title"
              @click="chosenId = quest.id"
            >
              <v-icon :icon="quest.icon" size="26" />
              <span class="text-label-small font-weight-bold">{{ quest.tag ?? `${quest.xp} XP` }}</span>
              <v-icon v-if="quest.done" icon="mdi-check-decagram" class="quest-tile__mark" />
              <span v-if="fresh.has(quest.id)" class="dot dot--error quest-tile__new" />
            </button>
          </li>
        </ul>

        <!-- La quête choisie ; au départ, la première qui reste à faire -->
        <div v-if="selected" class="quest-panel d-flex flex-wrap align-center ga-3 mt-2 pa-4" aria-live="polite">
          <ShapeBadge shape="diamond" :tone="selected.done ? 'secondary' : 'primary'" size="44px">
            <v-icon :icon="selected.done ? 'mdi-check-bold' : selected.icon" size="18" />
          </ShapeBadge>
          <div class="quest-panel__text flex-grow-1">
            <div class="d-flex align-center flex-wrap ga-2">
              <span class="text-title-small font-weight-bold">{{ selected.title }}</span>
              <v-chip size="x-small" rounded="lg" color="primary" prepend-icon="mdi-lightning-bolt">
                {{ selected.xp ? `+${selected.xp} XP` : 'Sans XP' }}
              </v-chip>
              <v-chip
                v-if="fresh.has(selected.id)"
                size="x-small"
                rounded="lg"
                color="error"
                prepend-icon="mdi-star-shooting"
              >
                Nouveau
              </v-chip>
            </div>
            <div class="text-body-small text-medium-emphasis mt-1">
              {{ selected.done ? 'Quête accomplie, bien joué !' : selected.description }}
            </div>
            <!-- Palier pas encore atteint : où en est le compte -->
            <div v-if="measured" class="d-flex align-center ga-2 mt-2 text-body-small font-weight-bold">
              <v-progress-linear
                v-if="measured.ratio !== null"
                :model-value="measured.ratio"
                color="primary"
                height="6"
                rounded
                rounded-bar
                :aria-label="measured.text"
              />
              <span class="flex-shrink-0">{{ measured.text }}</span>
            </div>
          </div>
          <v-btn
            v-if="!selected.done"
            color="primary"
            variant="flat"
            size="small"
            prepend-icon="mdi-play"
            @click="start(selected)"
          >
            {{ selected.action }}
          </v-btn>
        </div>

        <!-- Les autres chapitres n'apparaissent qu'une fois la prise en main terminée -->
        <div v-if="lockedCount" class="d-flex align-center ga-2 mt-3 text-body-small text-medium-emphasis">
          <v-icon icon="mdi-lock-clock" size="16" aria-hidden="true" />
          <span>Terminez la prise en main pour débloquer {{ lockedCount }} autres quêtes.</span>
        </div>

        <!-- Ce que la dernière quête rapporte -->
        <div v-else-if="!hasBadge" class="d-flex align-center flex-wrap ga-1 mt-3 text-body-small text-medium-emphasis">
          <v-icon icon="mdi-lock" size="14" aria-hidden="true" />
          <span>Terminez toutes les quêtes pour débloquer le badge</span>
          <v-icon icon="mdi-crown" size="16" aria-hidden="true" />
          <strong>Remplaçant légende</strong>
        </div>
      </div>
    </v-expand-transition>
  </section>
</template>

<script setup>
import { useAuthStore } from '@/stores/authStore';
import LevelMedal from './LevelMedal.vue';
import XpBadge from './XpBadge.vue';
import { METALS, metalVars } from './metals';
import { useOnboarding } from './queries';
import { useAssistanceStore } from '@/stores/assistanceStore';
import { CHAPTERS, levelOf, QUESTS } from './quests';

// `transfer` : ouvrir la fenêtre de transfert. `team` : la quête « équipe » a été lancée depuis le profil lui-même
const emit = defineEmits(['transfer', 'team']);

const router = useRouter();
const route = useRoute();
const authStore = useAuthStore();
const assistance = useAssistanceStore();
const { progress, hasBadge } = useOnboarding();
const titleId = useId();
const bodyId = useId();

const level = computed(() => (progress.value ? levelOf(progress.value.xp) : null));

const levelBar = computed(() => {
  const { from, next } = level.value;
  if (!next) return { ratio: 100, text: 'Niveau maximal', label: 'Niveau maximal atteint' };
  const gained = progress.value.xp - from;
  const needed = next.from - from;
  return {
    ratio: (gained / needed) * 100,
    text: `${gained} / ${needed} XP vers ${next.name}`,
    label: `${gained} XP sur ${needed} vers le niveau ${next.name}`,
  };
});

const lockedCount = computed(() => progress.value?.quests.filter((quest) => quest.locked).length ?? 0);

/** Les quêtes déverrouillées du serveur avec ce que la carte en montre, dans l'ordre conseillé */
const quests = computed(() => {
  const unlockedOnes = (progress.value?.quests ?? []).filter((quest) => !quest.locked);
  const served = new Map(unlockedOnes.map((quest) => [quest.id, quest]));
  return CHAPTERS.flatMap((chapter) => chapter.quests)
    .filter((id) => served.has(id) && QUESTS[id])
    .map((id) => ({ ...QUESTS[id], ...served.get(id) }));
});
// Les quêtes sans XP (annexes, imprévus, saison) ne comptent pas : le badge n'en dépend pas
const counted = computed(() => quests.value.filter((quest) => quest.xp));
const doneCount = computed(() => counted.value.filter((quest) => quest.done).length);

const chapters = computed(() =>
  CHAPTERS.map((chapter) => {
    const listed = quests.value.filter((quest) => chapter.quests.includes(quest.id));
    const done = listed.filter((quest) => quest.done).length;
    return {
      ...chapter,
      quests: listed,
      done,
      complete: done === listed.length,
      fresh: listed.some((quest) => fresh.value.has(quest.id)),
    };
  }).filter((chapter) => chapter.quests.length),
);

// Sans choix : le chapitre de la première quête qui reste à faire
const chosenChapterId = ref(null);
const shownChapter = computed(
  () =>
    chapters.value.find((chapter) => chapter.id === chosenChapterId.value) ??
    chapters.value.find((chapter) => !chapter.complete) ??
    chapters.value[0],
);
const shownChapterId = computed({
  get: () => shownChapter.value?.id,
  set: (id) => (chosenChapterId.value = id),
});

// Dans le chapitre montré : la quête choisie, sinon la première qui reste à faire
const chosenId = ref(null);
const selected = computed(() => {
  const listed = shownChapter.value?.quests ?? [];
  return listed.find((quest) => quest.id === chosenId.value) ?? listed.find((quest) => !quest.done);
});

/** L'avancement du palier choisi ; un solde n'a pas de barre : il monte ou descend vers son seuil */
const measured = computed(() => {
  const quest = selected.value;
  if (!quest || quest.done || quest.current === undefined) return null;
  return quest.id.startsWith('points')
    ? { ratio: null, text: `Solde actuel : ${quest.current} points` }
    : { ratio: (quest.current / quest.target) * 100, text: `${quest.current} / ${quest.target}` };
});

// Le serveur n'annonce une quête qu'à la lecture qui la constate : la carte s'en souvient tant qu'elle est affichée
const fresh = ref(new Set());
watch(
  () => progress.value?.unlocked,
  (unlocked) => {
    if (unlocked?.length) fresh.value = new Set([...fresh.value, ...unlocked]);
  },
  { immediate: true },
);

// Replié ou non : un confort propre à cet appareil. Sans choix, ouvert tant que le parcours n'est pas terminé
const storageKey = `celeste:xp-card:${authStore.userData.userId}`;
const readChoice = () => {
  try {
    return localStorage.getItem(storageKey);
  } catch {
    return null;
  }
};
const choice = ref(readChoice());
const open = computed(() => (choice.value ? choice.value === 'open' : !hasBadge.value));
const toggle = () => {
  choice.value = open.value ? 'closed' : 'open';
  try {
    localStorage.setItem(storageKey, choice.value);
  } catch {
    // Stockage indisponible : le choix vaut jusqu'au prochain affichage
  }
};

/** La fenêtre d'assistance s'ouvre d'ici ; les autres appartiennent à la page */
const start = (quest) => {
  if (quest.event === 'assistance') return assistance.open();
  if (quest.event) return emit(quest.event);
  const path = quest.to(authStore.userData.userId);
  // Déjà sur la page : y aller ne ferait rien, la page ouvre la fenêtre concernée
  if (quest.id === 'team' && path === route.path) return emit('team');
  return router.push(path);
};
</script>

<style scoped>
.xp-card {
  /* Bordure en dégradé : le fond plein couvre l'intérieur (padding-box), le dégradé se voit à travers la bordure transparente */
  --xp-border-from: rgba(var(--v-theme-surfaceContainer), 0.97);
  --xp-border-to: rgba(var(--v-theme-surfaceContainer), 0.7);
  container-type: inline-size;
  padding: 16px;
  border-radius: 24px;
  border: 3px solid transparent;
  background:
    linear-gradient(
        color-mix(in srgb, var(--metal-base) 12%, rgba(var(--v-theme-surfaceContainer), 0.9)),
        rgb(var(--v-theme-surfaceContainer))
      )
      padding-box,
    linear-gradient(0deg, var(--xp-border-from), var(--xp-border-to)) border-box;
}

.xp-card--legend {
  --xp-border-from: rgb(var(--v-theme-secondary));
  --xp-border-to: rgb(var(--v-theme-tertiary));
}

/* La barre du niveau prend la couleur du métal de sa médaille, à plat */
.xp-bar :deep(.v-progress-linear__determinate) {
  background: var(--metal-base) !important;
}

/* Toutes les étapes restent visibles : sur deux rangées quand la carte est étroite, sur une seule sinon */
.quest-map {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  list-style: none;
}

@container (min-width: 640px) {
  .quest-map {
    grid-template-columns: repeat(8, minmax(0, 1fr));
  }
}

.quest-tile {
  align-items: center;
  justify-content: center;
  min-height: 72px;
  --tile-radius: 16px;
}

/* Accomplie : teintée tant qu'elle n'est pas choisie (la sélection, elle, remplit la tuile) */
.quest-tile--done:not([aria-pressed='true']) {
  --tile-bg: rgba(var(--v-theme-primary), 0.16);
}

.quest-tile__mark {
  position: absolute;
  top: 2px;
  right: 2px;
  font-size: 16px !important;
}

.quest-tile__new {
  position: absolute;
  top: 7px;
  left: 7px;
}

.quest-panel {
  border-radius: 16px;
  background: rgba(var(--v-theme-onSurface), 0.04);
}

/* Sous cette largeur, le bouton passe à la ligne au lieu d'écraser le texte */
.quest-panel__text {
  flex-basis: 180px;
}
</style>
