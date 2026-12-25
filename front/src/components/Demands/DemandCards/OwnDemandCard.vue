<template>
  <div class="d-flex align-start ga-2">
    <div v-if="dot" class="dot dot-big" :class="dotClass" />
    <v-card
      v-touch-hold.mouse="openMenu"
      :class="[
        smAndDown ? ['pl-2', { 'demand-card__mobile': !filled }] : 'pl-4',
        { 'demand-card--owner': isOwner && !smAndDown },
      ]"
      variant="flat"
      rounded="lg"
      class="demand-card pa-3 flex-1-1"
      @click="openDetails"
      @contextmenu.prevent
    >
      <!-- Ma demande : cinq formes très discrètes en fond (pas dans le flux : la mise en page ne change pas) -->
      <template v-if="isOwner">
        <ArtTarget
          v-for="(spot, index) in ownerShapes"
          :key="index"
          class="art owner-shape"
          :shape="spot.shape"
          :tone="spot.tone"
          :outlined="spot.outlined"
          :rotation="spot.rotation"
          :style="{ top: spot.top, left: spot.left, width: spot.size }"
        />
      </template>
      <div class="d-flex align-start justify-space-between">
        <div class="d-flex align-start mr-3 ga-2">
          <v-icon v-if="isOwner" size="12" color="primary" style="height: 14px"> mdi-account-star-outline </v-icon>
          <span
            class="d-flex flex-column"
            style="font-weight: 800; font-size: 0.75rem; line-height: 1.15"
            :class="{ 'text-primary': isOwner }"
          >
            <span v-for="line in posterNameLines" :key="line">{{ line }}</span>
          </span>
          <!-- Équipe, date, icônes et points : centrés sur la première ligne du nom, même quand le nom tient sur deux lignes -->
          <div class="d-flex align-center ga-2" style="height: 14px">
            <TeamBadge v-if="!isOwner" :name="teamNameOf(poster?.currentTeam?.teamId)" />
            <div class="dot dot--xs" />
            <span class="text-body-small font-weight-medium text-medium-emphasis">{{
              formatDayMonth(posterDay(demand))
            }}</span>

            <template v-if="isMailingEnabled">
              <div class="dot dot--xs" />
              <v-icon
                class="opacity-70"
                :icon="demand?.mailStatus === 'sent' ? 'mdi-email-check-outline' : 'mdi-email-outline'"
                :color="demand?.mailStatus === 'sent' ? 'primary' : 'medium-emphasis'"
                size="x-small"
              />
            </template>

            <v-icon
              v-if="demand?.dependsOn?.length"
              size="x-small"
              color="primary"
              icon="mdi-link-variant"
              title="Liée à une autre demande"
              aria-label="Liée à une autre demande"
            />
            <v-icon v-if="demand?.comment" class="opacity-80" size="x-small" color="onBackground">
              mdi-comment-text-outline
            </v-icon>

            <v-chip variant="outlined" size="x-small" rounded="lg" class="font-weight-bold point-chip mr-2">
              <PointIcon :size="18" class="mr-1" />
              <span style="font-size: 0.875rem; font-weight: 600">{{ totalPoints }}</span>
              <v-icon
                v-if="hasVariablePoints"
                class="position-relative"
                color="primary"
                style="top: 0px"
                icon="mdi-tune"
              />
            </v-chip>
          </div>
        </div>

        <div class="d-flex align-start" style="height: 14px">
          <div class="d-flex align-center position-relative" style="width: 20px">
            <v-icon size="x-small"> {{ getDemandIcon(demand, authStore.userData.userId) }}</v-icon>
          </div>
        </div>
      </div>

      <div class="d-flex align-center ga-2 my-1">
        <div class="d-flex align-center ga-1 flex-wrap">
          <div v-if="firstShift" class="d-flex align-center ga-2">
            <span :style="{ fontWeight: isAccepted ? '500' : '800' }" style="font-size: 0.875rem; opacity: 0.7">{{
              firstShift
            }}</span>
          </div>
          <v-icon
            v-if="isAccepted"
            class="opacity-80"
            size="x-small"
            icon="mdi-arrow-right-drop-circle-outline"
            color="primary"
          />
          <div v-if="secondShift" class="d-flex align-center ga-2">
            <span style="font-size: 0.875rem; opacity: 0.7; font-weight: 800">{{ secondShift }}</span>
          </div>
        </div>
        <div class="mt-0">
          <div class="custom-small-chip">
            <span class="text-medium-emphasis">{{ labelOption }}</span>
          </div>
        </div>
      </div>

      <div class="d-flex align-center flex-shrink-0 justify-space-between">
        <div class="d-flex align-center ga-1">
          <v-icon class="opacity-80" size="x-small" icon="mdi-eye-outline" color="onBackground" />
          <span class="text-medium-emphasis" style="font-size: 0.7rem; font-weight: 600">{{
            demand?.seenBy?.length || 0
          }}</span>
        </div>

        <div class="d-flex align-center ml-4">
          <template v-if="accepter">
            <UserAvatar
              :size="20"
              :user="accepter"
              :ring="false"
              variant="flat"
              color="surfaceContainer"
              fallback="icon"
              icon="mdi-account-check-outline"
              class="mr-1"
            />
            <div class="d-flex align-center text-left ga-1">
              <span
                class="d-flex flex-column font-weight-bold"
                :class="isAccepter ? 'text-primary' : ''"
                style="max-width: 150px; font-size: 0.75rem; line-height: 1.15"
              >
                <span class="text-truncate">{{ fullName(accepter) }}</span>
              </span>
              <TeamBadge v-if="!isAccepter" :name="teamNameOf(accepter.currentTeam?.teamId)" />
            </div>
          </template>
          <template v-else>
            <div class="empty-accepter-avatar mr-1">
              <v-icon size="12" color="text-medium-emphasis"> mdi-account-question-outline </v-icon>
            </div>
          </template>
        </div>
      </div>
    </v-card>

    <!-- Menu d'un appui long : annuler (demandeur) ou se désister (accepteur) -->
    <CompactMenu
      v-model:open="menuOpen"
      :model-value="null"
      :items="menuItems"
      :target="menuTarget"
      label="Actions de la demande"
      @select="onMenuSelect"
    />
  </div>
</template>

<script setup>
import { posterDay } from '@/utils/dayFields.js';
import { formatDayMonth } from '@/utils/formatDate';
import { getDemandIcon } from '@/utils/demandToIcon.js';
import { useAuthStore } from '@/stores/authStore';
import { useMailingRule } from '@/queries/demands';
import { useDisplay } from 'vuetify';
import { useDemandDisplay } from '@/composables/useDemandDisplay.js';
import { getDisplayShiftName } from '@/utils/getEffectiveShiftTimes';
import { fullName } from '@/utils/names';

const { isMailingEnabled } = useMailingRule();
const { smAndDown } = useDisplay();
const authStore = useAuthStore();
const props = defineProps({
  demand: {
    type: Object,
    required: true,
  },
  dot: {
    type: Boolean,
    required: false,
    default: true,
  },
  // Garde le fond de la carte sur mobile (tableau de bord) ; sinon il est transparent sur mobile
  filled: {
    type: Boolean,
    default: false,
  },
});

const emit = defineEmits(['open-details', 'cancel-demand', 'withdraw-demand']);

const {
  poster,
  accepter,
  isOwner,
  isAccepter,
  isAccepted,
  teamNameOf,
  shiftName: offeredShift,
  hasVariablePoints,
  totalPoints,
} = useDemandDisplay(() => props.demand);

// Les cinq formes du fond d'une demande à moi : positions fixes (en % de la carte), formes et teintes choisies une fois pour toutes
const ownerShapes = [
  { shape: 'circle', tone: 'primary', outlined: false, rotation: 0, top: '-14%', left: '58%', size: '44px' },
  { shape: 'triangle', tone: 'secondary', outlined: true, rotation: 20, top: '52%', left: '80%', size: '36px' },
  { shape: 'square', tone: 'primary', outlined: true, rotation: 12, top: '60%', left: '38%', size: '28px' },
  { shape: 'hexagon', tone: 'primary', outlined: false, rotation: 0, top: '-20%', left: '88%', size: '30px' },
  { shape: 'diamond', tone: 'secondary', outlined: false, rotation: 0, top: '70%', left: '64%', size: '22px' },
];

// Menu de l'appui long : annuler si l'on est le demandeur, se désister si l'on est l'accepteur d'une demande acceptée
const menuOpen = ref(false);
const menuTarget = ref(undefined);

const menuItems = computed(() => {
  const items = [];
  if (isOwner.value) items.push({ title: 'Annuler', value: 'cancel', icon: 'mdi-delete-outline' });
  if (isAccepter.value && isAccepted.value) {
    items.push({ title: 'Se désister', value: 'withdraw', icon: 'mdi-account-minus-outline' });
  }
  return items;
});

const openMenu = ({ clientX, clientY }) => {
  if (!menuItems.value.length) return;
  menuTarget.value = [clientX, clientY];
  menuOpen.value = true;
};

const onMenuSelect = ({ value }) => {
  emit(value === 'cancel' ? 'cancel-demand' : 'withdraw-demand', props.demand);
};

// Le nom de l'auteur sur deux lignes : prénom, puis NOM
const posterNameLines = computed(() =>
  poster.value ? [poster.value.name, poster.value.lastName?.toUpperCase()].filter(Boolean) : ['Demandeur'],
);

// L'équipe où je travaillerai : celle de la vacation que je prends
const destinationTeamName = computed(() => {
  const { posterShift, accepterShift } = props.demand;
  return teamNameOf((isAccepter.value ? posterShift : accepterShift)?.teamId) || 'N/A';
});

// Une permutation montre ce que je donne, puis ce que je reçois
const receivedShift = computed(() => getDisplayShiftName(props.demand.accepterShift));
const firstShift = computed(() => (isOwner.value ? offeredShift.value : receivedShift.value));
const secondShift = computed(() => (isOwner.value ? receivedShift.value : offeredShift.value));

const dotClass = computed(() => {
  return {
    'dot-big--pending': props.demand?.status === 'open',
    'dot-big--owner': isOwner.value,
  };
});

const labelOption = computed(() => {
  if (props.demand?.accepterShift && isAccepted.value) {
    return 'Je permute dans équipe ' + destinationTeamName.value;
  }

  if (isAccepter.value && isAccepted.value && !props.demand?.accepterShift) {
    return 'Je remplace dans équipe ' + destinationTeamName.value;
  }

  if (isOwner.value && isAccepted.value && !props.demand?.accepterShift) {
    return 'Je suis remplacé';
  }

  if (isOwner.value && (props.demand?.status === 'open' || !props.demand?.accepterId)) {
    return 'En attente...';
  }

  return 'Statut inconnu';
});

const openDetails = () => {
  emit('open-details', props.demand);
};
</script>

<style scoped>
/* Scoped styles remain the same for visual consistency */
.demand-card {
  box-sizing: border-box;
  border-radius: 16px !important;
  transition: transform 0.2s ease-in-out;
  background-color: rgba(var(--v-theme-surfaceContainer), 0) !important;
  cursor: pointer;
}

/* Original status styles */

/* Original chip styles (adapted to new chip structure) */
.demand-card .point-chip {
  border: 1px solid rgba(var(--v-theme-onBackground), 0.001) !important;
  background: transparent !important;
  color: rgb(var(--v-theme-onBackground)) !important;
}

.demand-card {
  background-color: rgba(var(--v-theme-surfaceContainer), 1) !important;
}

/* Mes demandes : mince liseré primaire, tracé en ombre intérieure pour ne changer ni la taille ni la mise en page */
.owner-shape {
  position: absolute;
  z-index: -1; /* derrière le contenu, dans le contexte d'empilement de la carte */
  opacity: 0.1;
}

.demand-card--owner {
  box-shadow: inset 0 0 0 2px color-mix(in srgb, rgb(var(--v-theme-primary)) 20%, transparent);
}

.demand-card.demand-card__mobile {
  background-color: rgba(var(--v-theme-surfaceContainer), 0) !important;
}

/* Pastille d'en-tête (styles/dot.css) : 7 px, pleine, décalée ; atténuée si la demande est en attente, primaire pour son auteur */
.dot-big {
  --dot-size: 7px;
  --dot-color: rgb(var(--v-theme-onBackground));
  position: relative;
  top: 18px;
}

.dot-big--pending {
  opacity: 0.5;
}

.dot-big--owner {
  --dot-color: rgb(var(--v-theme-primary));
}

.empty-accepter-avatar {
  /* Mimic v-avatar size="small" (e.g., 28px) */
  width: 20px;
  height: 20px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  /* Dashed border styling */
  border: 1px dashed rgba(var(--v-theme-onBackground), 0.5);
  background: rgba(var(--v-theme-surfaceVariant), 0.01);
  /* Light background */
}

.custom-small-chip {
  border: 1px solid rgba(var(--v-theme-onBackground), 0.005) !important;
  color: rgba(var(--v-theme-onBackground), 0.87) !important;
  border-radius: 16px !important;
  font-weight: 500 !important;
  opacity: 0.9 !important;
  /* padding: 1px 6px !important; */
  background: rgba(var(--v-theme-surfaceContainer), 0.0005) !important;
  font-size: 0.65rem !important;
}
</style>
