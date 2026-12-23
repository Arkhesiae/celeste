<template>
  <div class="dashboard-page">
    <!-- Écran radar dans le coin haut-droit de la page, sous le contenu ; en parallaxe, il défile moins vite que la page -->
    <ParallaxLayer class="radar-layer">
      <ArtRadarField class="art art--radar" />
    </ParallaxLayer>

    <v-container ref="containerRef" class="dashboard-content" :class="smAndDown ? 'mb-n16' : ''">
      <Transition name="title-transition" appear>
        <WelcomeTitle :user-name="userName"> </WelcomeTitle>
      </Transition>
  <Transition name="donations-transition" appear>
        <Donations class="py-16 my-16"></Donations>
      </Transition>

      <!-- Parcours de découverte (expérimental) -->
      <XpCard v-if="authStore.userData.centerId && authStore.userData.preferences?.onboardingCard !== false" class="mb-4" @transfer="transferDialog = true" />

      <SetupAlerts />

      <!-- Bannières publiées par les administrateurs -->
      <BannerList />

      <v-row>
        <v-col cols="12" md="12" xl="12" offset-xl="0" class="pa-2">
          <PointsCardMobile v-if="smAndDown" :points="stats.points" class="my-8" @click="openPointSection" />
        </v-col>
      </v-row>
      <!-- Grille principale -->
      <v-row>
        <v-col
          cols="12"
          lg="auto"
          xl="auto"
          style="min-width: 0; width: 0"
          class="flex-grow-1 ga-4 d-flex flex-column"
        >
          <VacationCards />
          <DemandCards
            @open-details="openDemand"
            @cancel-demand="(demand) => demandDeps.handleCancel(demand)"
            @withdraw-demand="(demand) => demandDeps.handleWithdraw(demand)"
          />

          <UpcomingWorkWindow class="mt-8" />

          <CenterStatsSection class="mt-8" />
        </v-col>

        <!-- Sous `lg`, empilée sous la colonne de gauche (côte à côte, la colonne de gauche était écrasée) : le même écart qu'entre ses sections -->
        <v-col :class="mdAndDown ? 'mt-8' : 'right-col'">
          <!-- L'illustration est hors du flux, posée sur le bas du titre : la ligne a la hauteur du titre, comme dans la colonne de gauche -->
          <div class="position-relative mb-4">
            <span class="d-block text-title-large font-weight-medium pa-0"> Mon centre </span>
            <!-- TEMPORARY(christmas-theme): pour le sapin de Noël, mettre <UndrawChristmasTree style="width: 120px; ..." /> à la place de l'avion -->
            <UndrawAircraft class="art-illustration" style="width: 100px; right: 0; bottom: 0" />
          </div>

          <ActiveRotationCard />

          <RotationPointsTiles />

          <v-card elevation="0" class="pa-4" :class="smAndDown ? 'pb-16 mx-n3' : ''" color="surfaceContainer">
            <div class="d-flex ga-10 flex-column">
              <PointsCard
                v-if="!smAndDown"
                color="transparent"
                class="pa-0"
                :points="stats.points"
                :transactions="[]"
                @transfer="transferDialog = true"
                @show-history="transactionsDialog = true"
              />

              <DashboardCalendarSection
                @open-demand="openDemand"
                @replace-demand="(demand) => demandDeps.handleReplacement(demand)"
                @switch-demand="(demand) => demandDeps.handleSwitch(demand)"
                @cancel-demand="(demand) => demandDeps.handleCancel(demand)"
                @withdraw-demand="(demand) => demandDeps.handleWithdraw(demand)"
              />
            </div>

          </v-card>

          <DemandHeatmapCard class="my-4" />
<!--      <DotMapCard class="my-4" /> -->

        </v-col>
      </v-row>

      <v-bottom-sheet
        v-if="smAndDown"
        :model-value="pointSectionVisible"
        @update:model-value="pointSectionVisible = $event"
      >
        <PointsCard
          class="pa-4"
          :points="stats.points"
          :transactions="[]"
          @transfer="transferDialog = true"
          @show-history="transactionsDialog = true"
        />
      </v-bottom-sheet>

      <TransactionHistoryDialog v-model="transactionsDialog" />

      <TransferDialog v-model="transferDialog" />

      <DemandDependencies ref="demandDeps" />

      <!-- TEMPORARY(welcome-1.0) : fenêtre d'accueil de la version 1.0, montrée une seule fois -->
      <WelcomeV1Dialog />
    </v-container>
  </div>
</template>

<script setup>
// Onglet du bas : racine de ses pages, il retrouve son défilement (router/scrollRestoration.js)
definePage({ meta: { tab: 'dashboard' } });

import { useAuthStore } from '@/stores/authStore.js';
import { useDisplay } from 'vuetify';
import XpCard from '@/onboarding/XpCard.vue';

const authStore = useAuthStore();
const demandDeps = ref(null);
const userName = authStore.userData.name;
const pointSectionVisible = ref(false);

const { smAndDown, mdAndDown } = useDisplay();

// Stats
const stats = ref({
  remplacements: 0,
  permutations: 0,
  points: 0,
});

const transferDialog = ref(false);
const transactionsDialog = ref(false);

// Container padding tracking
const containerRef = ref(null);
const containerPaddingLeft = ref('0px');
const containerMarginLeft = ref('0px');
let resizeObserver = null;

const updatePadding = () => {
  const el = containerRef.value?.$el;
  if (!el) return;
  containerMarginLeft.value = getComputedStyle(el).marginLeft;
  containerPaddingLeft.value = getComputedStyle(el).paddingLeft;
};

const openDemand = (demand) => {
  demandDeps.value.openDemandDetails(demand);
};

const openPointSection = () => {
  pointSectionVisible.value = true;
};

onMounted(async () => {
  updatePadding();
  resizeObserver = new ResizeObserver(updatePadding);
  resizeObserver.observe(containerRef.value.$el);
});

onUnmounted(() => {
  resizeObserver?.disconnect();
});
</script>

<style scoped>
.dashboard-page {
  position: relative;
  /* Le radar, décalé vers le bas par la parallaxe, ne doit pas allonger la page : il est coupé au bord de la page */
  overflow: clip;
}

/* Le radar occupe le coin haut-droit de la page ; il est coupé par la couche, jamais par le contenu, et ne gêne aucun clic */
.radar-layer {
  position: absolute;
  top: 0;
  right: 0;
  width: min(820px, 100vw);
  aspect-ratio: 1;
  overflow: hidden;
  opacity: 0.99;
  pointer-events: none;
  z-index: 0;
}

.dashboard-content {
  position: relative;
  z-index: 1;
}

.right-col {
  max-width: 500px;
}

.title-transition-enter-active,
.title-transition-leave-active {
  transition: all 0.5s ease;
  transition-delay: 0.5s;
}

.title-transition-enter-from,
.title-transition-leave-to {
  opacity: 0;
  transition-delay: 0.5s;
  transform: translateY(-20px);
}

.donations-transition-enter-active,
.donations-transition-leave-active {
  transition: all 1s ease;
}

.donations-transition-enter-from,
.donations-transition-leave-to {
  opacity: 0;

  transform: translateY(20px);
}
</style>
