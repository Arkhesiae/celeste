<template>
  <v-container class="position-relative" :class="smAndDown ? 'pa-0' : ''">
    <div ref="container" class="w-100 my-16" :style="{ height: containerHeight + 'px' }">
      <div ref="sentinel" />
      <v-card ref="header" flat :style="headerStyle">
        <div class="d-flex align-start justify-space-between pa-6">
          <div class="d-flex align-start flex-column justify-space-between">
            <v-card-title v-if="!isSticky" class="text-headline-small pa-0 mb-4"> Profil </v-card-title>

            <div class="d-flex align-center justify-space-between">
              <div class="d-flex align-center">
                <UserAvatar :size="64" class="mr-4" />
                <div>
                  <div class="d-flex align-center ga-2 text-body-large">
                    {{ authStore.userData.name }}
                    <LevelTag v-if="progress && authStore.userData.centerId" :xp="progress.xp" />
                  </div>
                  <div class="text-body-small text-medium-emphasis">
                    {{ authStore.userData.email }}
                  </div>
                </div>
              </div>
            </div>
          </div>
          <v-btn icon variant="text" size="default" color="onBackground" @click="router.push(parametersPath(authStore.userData.userId))">
            <v-icon>mdi-cog-outline</v-icon>
          </v-btn>
        </div>

        <!-- Popup Numéro de téléphone manquant UserMenu Mobile -->
      </v-card>
    </div>

    <v-row v-if="!authStore.userData.phone" :class="smAndDown ? 'px-4' : ''">
      <v-col cols="12">
        <v-alert
          variant="elevated"
          class="cursor-pointer text-medium-emphasis"
          rounded="xl"
          color="error"
          icon="mdi-alert-circle-outline"
          density="compact"
          @click="router.push(parametersPath(authStore.userData.userId))"
        >
          Numéro de téléphone manquant
        </v-alert>
      </v-col>
    </v-row>

    <!-- Parcours de découverte (expérimental), le même que sur le tableau de bord -->
    <v-row v-if="authStore.userData.centerId" :class="smAndDown ? 'px-4' : ''">
      <v-col cols="12">
        <XpCard @transfer="transferDialog = true" @team="openAddDialog('Changement')" />
      </v-col>
    </v-row>

    <v-slide-y-transition appear>
      <v-row :class="smAndDown ? 'px-4' : ''">
        <v-col cols="12" md="4">
          <PointsCard
            @show-history="router.push(transactionHistoryPath(authStore.userData.userId))"
            rounded="xl"
            color="surfaceContainer"
            class="pa-6"
            height="100%"
            @transfer="transferDialog = true"
          />
        </v-col>
        <v-col :class="smAndDown ? 'my-16' : ''" cols="12" md="8">
          <UserTeamCard height="100%" @show-team-change-dialog="openAddDialog" />
        </v-col>
      </v-row>
    </v-slide-y-transition>

    <!-- Les chiffres personnels : sous la carte des points et celle de l'équipe -->
    <v-row v-if="authStore.userData.centerId" :class="smAndDown ? 'px-4' : 'mt-8'">
      <v-col cols="12">
        <MyStatsSection />
      </v-col>
    </v-row>

    <v-row :class="smAndDown ? 'px-4' : 'mt-16'">
      <v-col v-for="item in items" :key="item.id" cols="12" md="4">
        <!-- spaced="end" : le libellé prend la place disponible et le chevron (append) est poussé au bord -->
        <v-btn
          v-if="!smAndDown"
          block
          spaced="end"
          color="surfaceContainer"
          variant="flat"
          size="small"
          class="text-onSurface"
          height="80"
          @click="openItem(item)"
        >
          {{ item.title }}
          <template #append>
            <v-icon color="primary">mdi-chevron-right</v-icon>
          </template>
        </v-btn>
        <div v-else class="px-2 cursor-pointer" @click="openItem(item)">
          <div class="d-flex align-center ga-2 justify-space-between mb-6">
            <div class="d-flex align-center ga-2">
              <!-- <v-icon size="16" color="onSurface">{{ item.icon }}</v-icon> -->
              <span class="text-onSurface text-body-medium font-weight-medium">{{ item.title }}</span>
            </div>
            <v-icon color="onSurface"> mdi-chevron-right </v-icon>
          </div>
          <v-divider v-if="item.id !== items.length" />
        </div>
      </v-col>
    </v-row>
    <v-row :class="smAndDown ? 'px-4' : ''">
      <v-col cols="6" md="6">
        <v-btn
          v-if="authStore.userData.centerId"
          block
          spaced="end"
          append-icon="mdi-update"
          color="surfaceContainer"
          variant="flat"
          class="text-onSurface"
          height="64"
          @click="router.push('/information/patchnotes')"
        >
          Patchnotes
        </v-btn>
      </v-col>
      <v-col cols="6" md="6">
        <v-btn
          block
          spaced="end"
          append-icon="mdi-currency-eur"
          color="surfaceContainer"
          variant="flat"
          class="text-onSurface"
          height="64"
          @click="router.push('/information/financement')"
        >
          Financement
        </v-btn>
      </v-col>
    </v-row>
    <v-row :class="smAndDown ? 'px-4' : ''" class="mb-4">
      <v-col cols="12" md="4" order-lg="1" />
      <v-col cols="12" md="4" order-lg="1" />
      <v-col cols="12" md="4" order-lg="3" class="d-flex justify-center">
        <v-card
          color="surfaceContainerLow"
          width="200px"
          class="pa-6 cursor-pointer"
          height="48"
          flat
          @click="logout"
        >
          <div class="d-flex align-center justify-center h-100">
            <span class="text-body-large font-weight-medium text-error">Se déconnecter</span>
          </div>
        </v-card>
      </v-col>
    </v-row>

    <TransferDialog
      v-model="transferDialog"
    />

    <TeamChangeDialog
      v-model="showTeamChangeDialog"
      :dialog-mode="dialogMode"
      @on-submit="handleTeamChange"
      @on-close="closeAddDialog"
    />

    <TeamChangeImpactDialog
      v-model="showImpactDialog"
      :approval="impactApproval"
      :loading="isLoading"
      @confirm="confirmTeamChange"
      @cancel="cancelImpact"
    />

    <!-- Mobile : changement d'équipe et renfort en boutons flottants, ici et non dans la carte (sa transition crée un
         repère de position qui rangeait les boutons sous les autres éléments). Le principal réserve sa place au-dessus
         de la barre du bas (layout, order 1), le petit se range au-dessus (order 2). -->
    <template v-if="smAndDown && authStore.userData.centerId">
      <v-fab
        app
        layout
        :order="1"
        icon="mdi-account-switch-outline"
        color="primary"
        location="bottom end"
        aria-label="Changement d'équipe"
        @click="openAddDialog('Changement')"
      />
      <v-fab
        app
        :order="2"
        size="small"
        rounded="12"
        variant="flat"
        elevation="0"
        icon="mdi-handshake-outline"
        color="surfaceContainerHigh"
        location="bottom end"
        class="team-fab--small"
        aria-label="Renfort"
        @click="openAddDialog('Renfort')"
      />
    </template>
  </v-container>
</template>

<script setup>
import { useDisplay } from 'vuetify';
import { useTeamActions } from '@/queries/teams';
import { useAuthStore } from '@/stores/authStore.js';
import { useSnackbarStore } from '@/stores/snackbarStore.js';

import { useAssistanceStore } from '@/stores/assistanceStore.js';
import { parametersPath, transactionHistoryPath } from '@/utils/profilePaths.js';
import LevelTag from '@/onboarding/LevelTag.vue';
import XpCard from '@/onboarding/XpCard.vue';
import { useOnboarding } from '@/onboarding/queries';

const router = useRouter();

const { smAndDown } = useDisplay();
const { assignUserToTeam } = useTeamActions();
const authStore = useAuthStore();
const { progress } = useOnboarding();
const snackbarStore = useSnackbarStore();

const transferDialog = ref(false);
const dialogMode = ref('');
const showTeamChangeDialog = ref(false);
const showImpactDialog = ref(false);
const impactApproval = ref(null);
const pendingTeamChange = ref(null);
const isLoading = ref(false);
const isSticky = ref(false);
const sentinel = ref(null);
const containerHeight = ref(0);
const headerWidth = ref(0);
const observer = ref(null);
const container = ref(null);
const header = ref(null);
const safeMarginTop = ref(0);
let resizeObserver = null;
const userId = computed(() => authStore.userData.userId);

const assistance = useAssistanceStore();

// Une entrée mène à une page (`link`) ou fait une action (`action` : la fenêtre d'assistance)
const openItem = (item) => (item.action ? item.action() : router.push(item.link));

const items = ref([
  {
    id: 1,
    title: 'Mon centre',
    icon: 'mdi-airport',
    link: '/center/' + authStore.userData.centerId + '/teams',
  },
  {
    id: 2,
    title: 'Tour de service',
    icon: 'mdi-file-plus-outline',
    link: '/center/rotations',
  },
  {
    id: 3,
    title: 'Assistance',
    icon: 'mdi-message-outline',
    action: () => assistance.open(),
  },
]);

const openAddDialog = (mode) => {
  dialogMode.value = mode;
  showTeamChangeDialog.value = true;
};

const closeAddDialog = () => {
  showTeamChangeDialog.value = false;
};

const setContainerHeight = () => {
  if (container.value) {
    console.log(header.value.$el.offsetHeight + 'px');
    containerHeight.value = header.value.$el.offsetHeight;
  }
};

const setHeaderWidth = () => {
  if (container.value) {
    console.log(container.value.offsetWidth);
    headerWidth.value = container.value.offsetWidth;
  }
};

const handleTeamChange = async (data, conflictToReplace) => {
  try {
    isLoading.value = true;
    // Le remplacement d'une occurrence en conflit part dans la même requête (aperçu d'impact exact)
    const payload = {
      teamId: data.teamId,
      fromDate: data.fromDate,
      toDate: data.toDate,
      replaceOccurrenceId: conflictToReplace?._id,
    };
    const result = await assignUserToTeam(userId.value, payload);

    // 409 : des demandes / entrées de calendrier seraient annulées → confirmation détaillée
    if (result?.needsApproval) {
      pendingTeamChange.value = payload;
      impactApproval.value = result;
      closeAddDialog();
      showImpactDialog.value = true;
      return;
    }

    closeAddDialog();
    snackbarStore.showNotification(
      `Changement d'équipe validé à partir du ${data.fromDate.substring(0, 10)}`,
      'onPrimary',
      'mdi-crowd',
    );
  } catch (error) {
    snackbarStore.showNotification(error.message, 'error');
  } finally {
    isLoading.value = false;
  }
};

const confirmTeamChange = async () => {
  const payload = pendingTeamChange.value;
  if (!payload) return;

  try {
    isLoading.value = true;
    await assignUserToTeam(userId.value, { ...payload, confirmed: true });
    snackbarStore.showNotification(
      `Changement d'équipe validé à partir du ${payload.fromDate.substring(0, 10)}`,
      'onPrimary',
      'mdi-crowd',
    );
    cancelImpact();
  } catch (error) {
    snackbarStore.showNotification(error.message, 'error');
  } finally {
    isLoading.value = false;
  }
};

const cancelImpact = () => {
  showImpactDialog.value = false;
  impactApproval.value = null;
  pendingTeamChange.value = null;
};

const safeAreaTop = computed(() => {
  return getComputedStyle(document.documentElement).getPropertyValue('--safe-area-top') || '0px';
});

const logout = () => {
  authStore.logOut();
  router.push('/login');
};

// Gestionnaire d'événement de redimensionnement
const handleResize = () => {
  setHeaderWidth();
};

onMounted(() => {
  // Ajouter l'écouteur d'événement de redimensionnement
  resizeObserver = new ResizeObserver(handleResize);
  resizeObserver.observe(container.value);
  setContainerHeight();
  setHeaderWidth();
});

onMounted(async () => {
  try {
    isLoading.value = true;
    safeMarginTop.value = 64 + parseInt(safeAreaTop.value?.replace('px', ''));

    if (sentinel.value) {
      setTimeout(() => {
        observer.value = new IntersectionObserver(
          (entries) => {
            entries.forEach((entry) => {
              isSticky.value = !entry.isIntersecting;
            });
          },
          {
            root: null,
            rootMargin: `-${safeMarginTop.value}px 0px 0px 0px `,
            threshold: 1,
          },
        );
        observer.value.observe(sentinel.value);
      }, 400);
    }
  } catch (error) {
    console.error(error.message);
    snackbarStore.showNotification(error.message, 'onError');
  } finally {
    isLoading.value = false;
  }
});

onUnmounted(() => {
  resizeObserver.disconnect();
  if (observer.value) {
    observer.value.disconnect();
  }
});

const headerStyle = reactive({
  position: computed(() => (isSticky.value ? 'fixed' : 'relative')),
  background: computed(() => (isSticky.value ? 'rgba(var(--v-theme-background), 0.99)' : 'transparent')),
  top: computed(() => (isSticky.value ? safeMarginTop.value + 'px' : '0px')),
  borderRadius: computed(() => {
    if (isSticky.value && smAndDown.value) {
      return '0px 0px 24px 24px !important';
    }
    if (isSticky.value && !smAndDown.value) {
      return '0px 0px 0px 0px !important';
    }
    return '24px !important';
  }),
  transition: 'border-radius 0.3s ease, padding 0.3s ease, margin-top 0.3s ease, height 0.3s ease',
  width: computed(() => headerWidth.value + 'px'),
  boxShadow: computed(() =>
    isSticky.value && smAndDown.value
      ? '0 20px 20px 4px rgba(0, 0, 0, 0.096), 0 0 0 0px rgba(255, 255, 255, 0.000), 0 4px 8px rgba(0, 0, 0, 0.048)'
      : 'none',
  ),
  zIndex: '10',
  borderBottom: computed(() => (isSticky.value ? '1px solid rgba(var(--v-theme-onSurface), 0.1)' : 'none')),
});
</script>

<style scoped>
/* Petit bouton flottant : 40 px de large contre 56 px pour le principal ; 12 px de marge Vuetify + 8 px les centrent sur le même axe */
.team-fab--small :deep(.v-fab__container) {
  margin-inline-end: 20px;
}
</style>
