<template>
  <div>
    <div class="d-flex justify-space-between">
      <div class="d-flex align-center mr-3 ga-2 min-width-0">
        <UserAvatar :size="16" :user="poster" :ring="false" fallback="icon" />
        <span class="text-truncate" style="font-weight: 800; font-size: 0.75rem">{{
          fullName(poster) || 'Demandeur'
        }}</span>

        <TeamBadge :name="teamNameOf(poster?.currentTeam?.teamId)" />
        <div class="dot dot--xs" />
        <span class="text-body-small font-weight-medium text-medium-emphasis" style="white-space: nowrap">{{
          formatDayShort(demandDay(demand))
        }}</span>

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

        <v-icon v-if="isInterested" class="opacity-80" size="x-small" color="primary"> mdi-heart </v-icon>
      </div>

      <div class="d-flex align-center ga-2">
        <v-chip class="text-medium-emphasis px-0" size="small" rounded="pill" variant="text"> Il y a {{ age }} </v-chip>
        <div v-if="demand.isNew" class="new-dot" />
      </div>
    </div>

    <div
      v-touch-hold.mouse="openMenu"
      v-ripple
      class="long-press-target d-flex align-center bg-surfaceContainer demand justify-space-between pr-4 cursor-pointer"
      @click="openDetails"
      @contextmenu.prevent
    >
      <ArtRadarRings :decreasing="3" :rings="6" size="550%" :origin="{ x: '100%', y: '-20%' }" />

      <div class="pa-4 pl-8 pr-0 flex-shrink-0 position-relative">
        <div class="d-flex align-center flex-shrink-0 ga-3">
          <div class="pb-0 mb-0 d-flex align-center ga-2">
            <div class="d-flex align-center ga-2">
              <DemandTypeIcon :type="demand.type" />
            </div>
            <div>
              <span class="position-relative" style="top: 1px; font-size: 1.2rem; font-weight: 600">{{
                shiftName
              }}</span>
            </div>
          </div>
          <div class="d-flex align-start flex-column justify-space-between">
            <HourRange :hours="shiftHours" :ends-next-day="shiftHours.endsNextDay" />
            <div class="py-0 text-body-small text-disabled" style="line-height: 1.2; font-size: 11px !important">
              Dans équipe {{ teamNameOf(demand.posterShift?.teamId) }}
            </div>
          </div>
          <v-chip variant="outlined" size="small" rounded="lg" class="font-weight-bold point-chip mr-2">
            <PointIcon :size="20" class="mr-1" />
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

      <div class="d-flex align-center ga-2">
        <v-icon v-if="smAndDown" size="small"> mdi-chevron-right </v-icon>
        <div v-else class="d-flex align-center ga-2">
          <div :class="canSwitch ? 'order-2' : 'order-1'">
            <v-tooltip location="top" text="Cet utilisateur n'accepte pas cette permutation" :disabled="canSwitch">
              <template #activator="{ props: activatorProps }">
                <v-btn
                  v-if="demand.type === 'hybrid' || demand.type === 'switch'"
                  v-bind="activatorProps"
                  icon
                  :class="{ disabled: !canSwitch, 'main-btn': canSwitch }"
                  flat
                  variant="text"
                  size="small"
                  rounded="xl"
                  @click.stop="handleSwitch"
                >
                  <v-icon> mdi-swap-horizontal </v-icon>
                </v-btn>
              </template>
            </v-tooltip>
          </div>
          <div v-if="demand.type !== 'switch'" :class="canSwitch ? 'order-1' : 'order-2'">
            <v-btn
              icon
              :class="canSwitch ? 'secondary-btn' : 'main-btn'"
              flat
              variant="text"
              size="small"
              rounded="xl"
              @click.stop="handleReplace"
            >
              <v-icon> mdi-account-arrow-left-outline </v-icon>
            </v-btn>
          </div>
        </div>
      </div>
    </div>
    <div class="d-flex align-center justify-end ga-1 text-disabled">
      <v-icon size="12" color="onBackground" class="text-disabled opacity-50"> mdi-eye-outline </v-icon>
      <span class="text-body-small font-weight-medium text-disabled">{{ demand?.seenBy?.length || 0 }}</span>
    </div>

    <!-- Menu d'un appui long : ce que l'on peut faire de cette demande -->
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
import { demandDay } from '@/utils/dayKey';
import { formatDayShort } from '@/utils/formatDay';
import { useSnackbarStore } from '@/stores/snackbarStore';
import { useDemandActions } from '@/queries/demands';
import { useAuthStore } from '@/stores/authStore';
import { useDisplay } from 'vuetify';
import { useDemandDisplay } from '@/composables/useDemandDisplay.js';
import { fullName } from '@/utils/names';
import { sameId } from '@/utils/ids';

const props = defineProps({
  demand: {
    type: Object,
    required: true,
  },
});

const emit = defineEmits(['open-details', 'handle-replacement', 'handle-switch']);

const { smAndDown } = useDisplay();
const authStore = useAuthStore();
const snackbarStore = useSnackbarStore();
const { markInterest: sendInterest } = useDemandActions();
const { poster, teamNameOf, shiftName, shiftHours, hasVariablePoints, totalPoints, age } = useDemandDisplay(
  () => props.demand,
);

const openDetails = () => {
  emit('open-details', props.demand);
};

const canSwitch = computed(() => props.demand?.canSwitch);

const isInterested = computed(() => {
  return Boolean(props.demand?.interested?.some((userId) => sameId(userId, authStore.userData.userId)));
});

// Menu de l'appui long : remplacer, permuter (selon le type et ce que la permutation permet) et marquer son intérêt
const menuOpen = ref(false);
const menuTarget = ref(undefined);

const menuItems = computed(() => {
  const items = [];
  if (props.demand.type !== 'switch') {
    items.push({ title: 'Remplacer', value: 'replace', icon: 'mdi-account-arrow-left-outline' });
  }
  if (props.demand.type !== 'substitution' && canSwitch.value) {
    items.push({ title: 'Permuter', value: 'switch', icon: 'mdi-swap-horizontal' });
  }
  if (!isInterested.value) items.push({ title: 'Marquer mon intérêt', value: 'interest', icon: 'mdi-heart-outline' });
  return items;
});

const openMenu = ({ clientX, clientY }) => {
  if (!menuItems.value.length) return;
  menuTarget.value = [clientX, clientY];
  menuOpen.value = true;
};

const onMenuSelect = ({ value }) => {
  if (value === 'replace') handleReplace();
  else if (value === 'switch') handleSwitch();
  else if (value === 'interest') handleInterest();
};

const handleInterest = async () => {
  try {
    const { demand } = await sendInterest(props.demand._id);
    // Le serveur bascule l'intérêt : ce qu'il renvoie dit s'il est marqué ou retiré
    const marked = demand.interested.some((userId) => sameId(userId, authStore.userData.userId));
    snackbarStore.showSuccess(marked ? 'Intérêt marqué' : 'Intérêt retiré');
  } catch (error) {
    snackbarStore.showError("Erreur lors du marquage de l'intérêt : " + error.message);
  }
};

const handleSwitch = () => {
  emit('handle-switch', props.demand);
};

const handleReplace = () => {
  emit('handle-replacement', props.demand);
};
</script>

<style scoped>
.demand {
  border-radius: 20px !important;
  position: relative;
  overflow: hidden;
  isolation: isolate;
}

.main-btn {
  border: 1px solid rgba(var(--v-theme-primary), 0.1) !important;
}

.new-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background-color: rgba(var(--v-theme-primary), 0.5);
  box-shadow: 0 0 5px rgba(33, 150, 243, 0.5);
  animation: pulse-blue 2s infinite;
}

@keyframes pulse-blue {
  0% {
    transform: scale(0.95);
    box-shadow: 0 0 0 0 rgba(33, 150, 243, 0.7);
  }

  70% {
    transform: scale(1);
    box-shadow: 0 0 0 5px rgba(33, 150, 243, 0);
  }

  100% {
    transform: scale(0.95);
    box-shadow: 0 0 0 0 rgba(33, 150, 243, 0);
  }
}

.point-chip {
  border: 1px solid rgba(var(--v-theme-onBackground), 0.01) !important;
  background: transparent !important;
  color: rgb(var(--v-theme-onBackground)) !important;
}

.long-press-target {
  user-select: none;
  -webkit-user-select: none;
  -webkit-touch-callout: none;
  touch-action: pan-y;
}

.disabled {
  opacity: 0.5;
}
</style>
