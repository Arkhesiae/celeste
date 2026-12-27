<template>
  <!-- Compacte, sur le modèle de « Mes points » : une ligne d'en-tête (icône, titre, depuis quand ; l'équipe à droite), puis le renfort,
       les actions, ce qui est à venir et la frise. La carte prend la hauteur de son contenu -->
  <v-card elevation="0" class="pa-4 d-flex flex-column ga-4" color="surfaceContainer">
    <div class="d-flex align-center ga-4">
      <div class="team-icon bg-primaryContainer text-onPrimaryContainer" aria-hidden="true">
        <v-icon size="22">mdi-account-group-outline</v-icon>
      </div>

      <div class="flex-grow-1 min-width-0">
        <div class="d-flex align-center">
          <p class="text-body-medium font-weight-bold mb-0">Mon équipe</p>
          <v-btn
            icon="mdi-information-outline"
            variant="text"
            size="x-small"
            class="ml-1 text-medium-emphasis"
            aria-label="Comment fonctionne mon équipe ?"
            @click="showInfo = true"
          />
        </div>
        <p class="text-body-small text-disabled mt-n1 mb-0">
          {{ permanentTeam ? `depuis le ${formattedPermanentTeamDate}` : 'Aucune équipe' }}
        </p>
      </div>

      <!-- L'équipe dans une pastille de la hauteur de l'icône : centrée sur la ligne, avec sa marge -->
      <span v-if="permanentTeam" class="team-name text-title-large font-weight-bold text-primary">
        <span class="text-truncate">{{ permanentTeam.teamName }}</span>
      </span>
    </div>

    <v-menu v-if="showTemporaryTeamChip" location="bottom end" offset="10" @click.stop>
      <template #activator="{ props }">
        <v-chip
          v-bind="props"
          color="onBackground"
          rounded="lg"
          class="align-self-start"
          prepend-icon="mdi-handshake-outline"
        >
          Renforce l'équipe {{ temporaryTeam?.teamName }} jusqu'au {{ formattedTemporaryTeamDate }} inclus
        </v-chip>
      </template>
      <v-list rounded="xl" class="pa-4" bg-color="onBackground">
        <v-list-item rounded="xl" prepend-icon="mdi-delete-outline" @click="handleDeleteOccurrence(temporaryTeam?._id)">
          <v-list-item-title>Annuler le renfort</v-list-item-title>
        </v-list-item>
      </v-list>
    </v-menu>

    <!-- Sur mobile, ces deux actions sont des boutons flottants (page du profil) -->
    <div v-if="hasCenter" class="d-flex flex-wrap ga-2">
      <v-btn
        class="d-none d-md-inline-flex"
        prepend-icon="mdi-account-switch-outline"
        size="small"
        variant="flat"
        color="primary"
        @click="promptDialog('Changement')"
      >
        Changement d'équipe
      </v-btn>
      <v-btn
        class="d-none d-md-inline-flex"
        prepend-icon="mdi-handshake-outline"
        size="small"
        variant="tonal"
        @click="promptDialog('Renfort')"
      >
        Renfort
      </v-btn>
      <v-btn
        v-if="permanentTeam"
        prepend-icon="mdi-account-arrow-right-outline"
        size="small"
        variant="text"
        color="error"
        @click="handleLeaveTeam"
      >
        Quitter l'équipe
      </v-btn>
    </div>
    <div v-else class="bg-error text-onError pa-3 rounded-lg ga-2 d-flex align-center">
      <v-icon>mdi-alert-outline</v-icon>
      Aucun centre
    </div>

    <div class="d-flex flex-column ga-2">
      <div class="d-flex align-center justify-space-between">
        <span class="text-title-small">
          {{ nextOccurrences?.length > 0 ? 'À venir' : 'Aucun changement à venir' }}
        </span>
        <v-btn
          variant="text"
          size="small"
          append-icon="mdi-history"
          @click="$router.push('/profile/' + authStore.userData.userId + '/change-history')"
        >
          Historique
        </v-btn>
      </div>
      <TeamOccurrence
        v-for="nextOccurrence in nextOccurrences"
        :key="nextOccurrence._id"
        :occurrence="nextOccurrence"
        @delete-occurrence="handleDeleteOccurrence"
      />
    </div>

    <!-- Mes équipes sur ~1 an : passé, présent et à venir ; les renforts sont hachurés -->
    <TeamTimeline
      v-if="timelineWindow"
      :rows="timelineRows"
      :window="timelineWindow"
      :today="todayInCenter()"
      empty-text="Aucune équipe sur cette période."
    />
  </v-card>

  <!-- Dialogue d'information pour mobile -->

  <GenericDialog v-if="smAndDown" v-model="showInfo" title="Comment fonctionne mon équipe ?" retain-focus>
    <template #content>
      <p class="mb-4">Votre équipe actuelle est affichée en haut de la carte. Vous pouvez :</p>
      <div class="mb-4 d-flex flex-column ga-2">
        <span class="text-title-small">Changer d'équipe en cliquant sur le bouton "Changement d'équipe"</span>
        <span class="text-title-small">Renforcer une autre équipe en cliquant sur le bouton "Renfort"</span>
        <span class="text-title-small">Consulter votre historique et vos changements à venir</span>
      </div>
    </template>
  </GenericDialog>

  <!-- Panneau latéral pour desktop -->
  <teleport to="body">
    <v-navigation-drawer
      v-model="showInfo"
      style="z-index: 3500 !important"
      location="right"
      temporary=""
      order="-4"
      width="500"
      class="d-none d-md-block"
    >
      <v-card class="pa-6" flat>
        <v-card-text class="pa-6">
          <h2 class="text-headline-small mb-4">Comment fonctionne mon équipe ?</h2>
          <p class="mb-4">Votre équipe actuelle est affichée en haut de la carte. Vous pouvez :</p>
          <div class="mb-4 d-flex flex-column ga-2">
            <span class="text-title-small">Changer d'équipe en cliquant sur le bouton "Changement d'équipe"</span>
            <span class="text-title-small">Renforcer une autre équipe en cliquant sur le bouton "Renfort"</span>
            <span class="text-title-small">Consulter votre historique et vos changements à venir</span>
          </div>
        </v-card-text>
      </v-card>
    </v-navigation-drawer>
  </teleport>

  <ConfirmationDialog
    v-model="showConfirmationDialog"
    :title="pendingChange?.title ?? ''"
    :text="pendingChange?.text ?? ''"
    :icon="pendingChange?.icon"
    icon-color="error"
    :confirm-text="pendingChange?.confirmText"
    @confirm="confirmChange"
  />

  <TeamChangeImpactDialog
    v-model="showImpactDialog"
    :approval="impactApproval"
    :loading="impactLoading"
    @confirm="confirmChangeWithImpact"
    @cancel="cancelImpact"
  />
</template>

<script setup>
import { teamOccurrenceDays } from '@/utils/dayKey';
import { formatDayLong } from '@/utils/formatDay';
import { useMyTeamOccurrences, useTeamActions, useUserTeamTimeline } from '@/queries/teams';
import { todayInCenter } from '@/queries/centers';
import { useAuthStore } from '@/stores/authStore.js';
import { useSnackbarStore } from '@/stores/snackbarStore.js';
import { useDisplay } from 'vuetify';

const emit = defineEmits(['show-team-change-dialog']);

const { smAndDown } = useDisplay();
const showInfo = ref(false);
const showConfirmationDialog = ref(false);
// La suppression ou le départ à confirmer : textes du dialogue et écriture `run(confirmed)`
const pendingChange = ref(null);
const showImpactDialog = ref(false);
const impactApproval = ref(null);
const impactLoading = ref(false);

const promptDialog = (mode) => {
  emit('show-team-change-dialog', mode);
};

const authStore = useAuthStore();
const userId = computed(() => authStore.userData.userId);
const { teamOccurrences } = useMyTeamOccurrences();
const { userTeamTimeline } = useUserTeamTimeline(userId);
const { deleteTeamOccurrence, leaveTeam } = useTeamActions();
const snackbarStore = useSnackbarStore();

// Frise des équipes de l'utilisateur (une ligne par équipe)
const timelineWindow = computed(() => userTeamTimeline.value?.window ?? null);
const timelineRows = computed(() =>
  (userTeamTimeline.value?.teams ?? []).map((team) => ({
    key: team.teamId,
    label: `Équipe ${team.teamName ?? '?'}`,
    segments: team.segments,
  })),
);
const hasCenter = computed(() => !!authStore.userData.centerId);

const permanentTeam = computed(() => teamOccurrences.value?.permanentTeam);
const temporaryTeam = computed(() => teamOccurrences.value?.temporaryTeam);
const nextOccurrences = computed(() => teamOccurrences.value?.nextOccurrences);

const formattedPermanentTeamDate = computed(() => {
  return formatDayLong(teamOccurrenceDays(permanentTeam.value).from);
});

const formattedTemporaryTeamDate = computed(() => {
  return formatDayLong(teamOccurrenceDays(temporaryTeam.value).to);
});

const showTemporaryTeamChip = computed(() => temporaryTeam.value);

const handleDeleteOccurrence = (occurrenceId) => {
  pendingChange.value = {
    title: 'Suppression du changement',
    text: 'Êtes-vous sûr de vouloir supprimer ce changement ? Cette action est irréversible.',
    icon: 'mdi-delete-outline',
    confirmText: 'Supprimer',
    run: (confirmed) => deleteTeamOccurrence(userId.value, occurrenceId, confirmed),
  };
  showConfirmationDialog.value = true;
};

const handleLeaveTeam = () => {
  pendingChange.value = {
    title: "Quitter l'équipe",
    text: `Vous n'aurez plus d'équipe à partir d'aujourd'hui. Vos changements d'équipe et renforts à venir seront aussi supprimés.`,
    icon: 'mdi-account-arrow-right-outline',
    confirmText: 'Quitter',
    run: (confirmed) => leaveTeam(userId.value, confirmed),
  };
  showConfirmationDialog.value = true;
};

const confirmChange = async () => {
  try {
    const result = await pendingChange.value.run(false);

    // 409 : des demandes / entrées de calendrier seraient annulées → confirmation détaillée
    if (result?.needsApproval) {
      impactApproval.value = result;
      showImpactDialog.value = true;
    }
  } catch (error) {
    snackbarStore.showError(error.message);
  }
};

const confirmChangeWithImpact = async () => {
  try {
    impactLoading.value = true;
    await pendingChange.value.run(true);
  } catch (error) {
    snackbarStore.showError(error.message);
  } finally {
    impactLoading.value = false;
    cancelImpact();
  }
};

const cancelImpact = () => {
  showImpactDialog.value = false;
  impactApproval.value = null;
};
</script>

<style scoped>
/* La pastille de l'icône, à la taille de l'icône des points de « Mes points » */
.team-icon {
  display: grid;
  place-items: center;
  flex: none;
  width: 40px;
  height: 40px;
  border-radius: 12px;
}

/* L'équipe : même hauteur et même rayon que la pastille de l'icône, le nom centré, au moins carrée */
.team-name {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: none;
  min-width: 40px;
  max-width: 40%;
  height: 40px;
  padding-inline: 12px;
  border-radius: 12px;
  line-height: 1;
  background: rgba(var(--v-theme-primary), 0.12);
}
</style>
