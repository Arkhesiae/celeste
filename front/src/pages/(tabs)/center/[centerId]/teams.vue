<template>
  <v-container>
    <MainTitle
      :title="centerName"
      subtitle="Liste des équipes et leurs membres"
      :back-button="authStore.userData.adminType === 'master'"
      back-to="/center/centers"
    >
      <template #actions>
        <div class="d-flex ga-3">
          <v-btn
            v-if="!smAndDown"
            variant="tonal"
            color="primary"
            prepend-icon="mdi-account-group-outline"
            @click="router.push({ path: '/center/users', query: { center: centerId } })"
          >
            Utilisateurs
          </v-btn>
          <v-btn
            v-if="!smAndDown"
            variant="tonal"
            color="primary"
            prepend-icon="mdi-file-clock-outline"
            @click="router.push({ path: '/center/rotations', query: { center: centerId } })"
          >
            Tours de service
          </v-btn>
          <v-btn v-if="!smAndDown" color="primary" prepend flat prepend-icon="mdi-plus" @click="openAddTeamDialog">
            Ajouter une équipe
          </v-btn>
        </div>
      </template>
    </MainTitle>

    <!-- Mobile : boutons d'action flottants. Même ordre (0) que la barre du bas et monté avant elle, le principal se plaçait
         dessous ; order="1" le range après la barre, donc au-dessus d'elle, et `layout` y réserve sa place pour que les petits
         (Utilisateurs, Tours de service : les boutons du titre sur ordinateur) s'empilent au-dessus (order 2 puis 3), comme sur le profil. -->
    <template v-if="smAndDown">
      <v-fab
        app
        layout
        :order="1"
        icon="mdi-plus"
        color="primary"
        location="bottom end"
        aria-label="Ajouter une équipe"
        @click="openAddTeamDialog"
      />
      <v-fab
        app
        layout
        :order="2"
        size="small"
        rounded="12"
        variant="flat"
        elevation="0"
        icon="mdi-account-group-outline"
        color="surfaceContainerHigh"
        location="bottom end"
        class="center-fab--small"
        aria-label="Utilisateurs"
        @click="router.push({ path: '/center/users', query: { center: centerId } })"
      />
      <v-fab
        app
        :order="3"
        size="small"
        rounded="12"
        variant="flat"
        elevation="0"
        icon="mdi-file-clock-outline"
        color="surfaceContainerHigh"
        location="bottom end"
        class="center-fab--small"
        aria-label="Tours de service"
        @click="router.push({ path: '/center/rotations', query: { center: centerId } })"
      />
    </template>

    <v-alert v-if="teamCountWarning" type="warning" rounded="xl" class="mb-4" icon="mdi-alert-outline">
      {{ teamCountWarning }}
    </v-alert>

    <!-- Les filtres de toutes les listes (FilterChipGroup, comme la page des demandes), avec le tri et la recherche -->
    <FilterChipGroup
      v-model="selectedFilter"
      v-model:sort="sortBy"
      v-model:sort-order="sortDirection"
      v-model:search="searchQuery"
      :filters="teamFilters"
      :sort-options="teamSortOptions"
      searchable
      search-label="Rechercher une équipe"
      class="mb-4"
    />

    <v-row>
      <v-col v-if="filteredAndSortedTeams.length === 0" cols="12" class="d-flex flex-column align-center ga-4 py-8">
        <UndrawNobodyHome class="art-illustration art-illustration--static" style="width: 260px" />
        <span class="text-medium-emphasis text-title-small">Aucune équipe trouvée</span>
      </v-col>
      <v-col v-for="team in filteredAndSortedTeams" :key="team._id" cols="12" md="6" lg="6">
        <TeamCard
          :team="team"
          :is-admin="isAdmin"
          :members-count="teamMembers(team._id).length + teamRenforts(team._id).length"
          :renforts-count="teamRenforts(team._id).length"
          :cycle-start-date="getCycleStartLabel(team)"
          :next-cycle-date="getNextCycleDate(team)"
          :current-day="getCurrentCycleDay(team)"
          @edit-team-name="openEditTeamNameDialog"
          @edit-cycle="openCycleDialog"
          @remove-team="removeTeam"
          @view-members="openMembersPanel"
          @open-grid="openGrid"
        />
      </v-col>
    </v-row>

    <!-- Grille de l'équipe (la page /planning/grid affiche la même) -->
    <GenericDialog v-model="gridDialog" :title="gridTitle" max-width="1200px">
      <template #content>
        <TeamGridView v-if="gridDialog" :center-id="centerId" :team-id="gridTeamId" @change="onGridChange" />
      </template>
    </GenericDialog>

    <!-- Dialog pour ajouter une équipe -->
    <BaseDialog v-model="addTeamDialog" title="Ajouter une équipe" icon="mdi-account-group-outline" :max-width="500">
      <v-text-field
        v-model="newTeamName"
        label="Nom de l'équipe"
        variant="outlined"
        rounded="xl"
        hide-details
        required
      />

      <template #actions>
        <v-spacer />
        <v-btn variant="text" @click="addTeamDialog = false">Annuler</v-btn>
        <v-btn @click="addNewTeam">Enregistrer</v-btn>
      </template>
    </BaseDialog>

    <!-- Dialog pour la position de l'équipe dans le cycle -->
    <base-dialog
      v-model="cycleDialog"
      :title="`Position de l'équipe ${selectedTeam?.name ?? ''}`"
      max-width="600"
      persistent
    >
      <p class="text-body-medium mb-4">Aujourd'hui, à quel jour du tour de service cette équipe se trouve-t-elle ?</p>
      <v-alert v-if="!rotationLength" type="info" color="info" density="compact" rounded="xl" class="mb-4">
        Aucun tour de service actif : les jours sont numérotés d'après le nombre d'équipes ({{ cycleDays.length }}). Les
        vacations apparaîtront quand un tour sera activé.
      </v-alert>
      <CycleDayPicker
        v-if="cycleDays.length"
        v-model="selectedCycleDay"
        :days="cycleDays"
        :occupants="cycleOccupants"
        :current-position="currentCyclePosition"
        :time-zone="centerTimeZone"
      />
      <v-alert v-if="swapTarget" type="warning" density="compact" rounded="lg" class="mt-4">
        Ce jour est celui de l'équipe {{ swapTarget }} : les deux équipes échangeront leurs positions.
      </v-alert>
      <template #actions>
        <v-spacer />
        <v-btn variant="text" @click="closeCycleDialog"> Annuler </v-btn>
        <v-btn
          :loading="cycleSaving"
          :disabled="!selectedCycleDay || selectedCycleDay === currentCyclePosition"
          @click="saveCyclePosition(!!swapTarget)"
        >
          {{ swapTarget ? 'Échanger' : 'Définir' }}
        </v-btn>
      </template>
    </base-dialog>

    <!-- Avertissement : le changement de position annulerait des demandes et des entrées de calendrier -->
    <CycleChangeImpactDialog
      v-model="cycleImpactDialog"
      :impact="cycleImpact"
      :loading="cycleSaving"
      @confirm="saveCyclePosition(!!swapTarget, true)"
    />

    <!-- Suppression d'une équipe : qui la perd et ce qui sera annulé, avant confirmation -->
    <TeamDeletionDialog
      v-model="deletionDialog"
      :impact="deletionImpact"
      :loading="deletingTeam"
      @confirm="confirmTeamDeletion"
    />

    <!-- Dialog pour modifier le nom de l'équipe -->
    <BaseDialog v-model="editTeamNameDialog" title="Modifier le nom de l'équipe" :max-width="360">
      <v-text-field v-model="editedTeamName" variant="underlined" label="Nom de l'équipe" hide-details required />

      <template #actions>
        <v-spacer />
        <v-btn variant="text" @click="editTeamNameDialog = false">Annuler</v-btn>
        <v-btn @click="renameTeam">Enregistrer</v-btn>
      </template>
    </BaseDialog>

    <!-- Dialog pour réorganiser les équipes -->
    <BaseDialog v-model="reorderDialog" title="Réorganiser les équipes" persistent :max-width="800">
      <div class="text-body-medium text-medium-emphasis mb-4">
        Glissez-déposez les équipes pour modifier leur ordre. L'ordre sera sauvegardé automatiquement.
      </div>
      <VueDraggable
        v-model="orderedTeams"
        :animation="150"
        ghost-class="ghost"
        target=".sort-target"
        class="d-flex flex-column ga-2 pr-4 rounded"
        style="width: 300px; background-color: rgba(var(--v-theme-onSurface), 0.05)"
      >
        <TransitionGroup type="transition" tag="div" name="fade" class="sort-target">
          <div
            v-for="item in orderedTeams"
            :key="item._id"
            class="cursor-move my-4 rounded-lg pa-2"
            style="background-color: rgba(var(--v-theme-background), 1)"
          >
            <v-icon>mdi-drag</v-icon>
            {{ item.name }}
          </div>
        </TransitionGroup>
      </VueDraggable>

      <template #actions>
        <v-spacer />
        <v-btn variant="text" @click="closeReorderDialog">Fermer</v-btn>
      </template>
    </BaseDialog>

    <!-- Panneau latéral pour les membres -->
    <v-navigation-drawer
      v-if="!smAndDown"
      v-model="membersPanel"
      location="right"
      order="-6"
      style="z-index: 3000"
      width="460"
      floating
      temporary
    >
      <v-card-title class="d-flex justify-space-between align-center pa-4">
        <span class="text-title-large">Equipe {{ selectedTeamForMembers?.name }}</span>
        <v-btn variant="text" icon @click="membersPanel = false">
          <v-icon>mdi-close</v-icon>
        </v-btn>
      </v-card-title>
      <v-card-text>
        <TeamMembersList
          :members="teamMembers(selectedTeamForMembers?._id)"
          :renforts="teamRenforts(selectedTeamForMembers?._id)"
          :timeline="timelineOfTeam(selectedTeamForMembers?._id)"
          :timeline-window="timelineWindow"
        />
      </v-card-text>
    </v-navigation-drawer>

    <!-- Feuille du bas pour les membres -->
    <v-bottom-sheet v-if="smAndDown" v-model="membersPanel">
      <v-card rounded="0">
        <v-card-title class="d-flex justify-space-between align-center pa-4">
          <span class="text-title-large">Membres de l'équipe {{ selectedTeamForMembers?.name }}</span>
          <v-btn variant="text" icon @click="membersPanel = false">
            <v-icon>mdi-close</v-icon>
          </v-btn>
        </v-card-title>
        <v-card-text>
          <TeamMembersList
            :members="teamMembers(selectedTeamForMembers?._id)"
            :renforts="teamRenforts(selectedTeamForMembers?._id)"
            :timeline="timelineOfTeam(selectedTeamForMembers?._id)"
            :timeline-window="timelineWindow"
          />
        </v-card-text>
      </v-card>
    </v-bottom-sheet>
  </v-container>
</template>

<script setup>
import { useCenterTeams, useTeamActions } from '@/queries/teams';
import { useTeamMembers } from '@/queries/users';
import { useSnackbarStore } from '@/stores/snackbarStore';
import { VueDraggable } from 'vue-draggable-plus';
import { useRotations } from '@/queries/rotations';
import { useCenters } from '@/queries/centers';
import { useDisplay } from 'vuetify';
import { useAuthStore } from '@/stores/authStore';
import { Temporal } from 'temporal-polyfill';
import { toDateKey } from '@/utils/dateKey';

const router = useRouter();
const route = useRoute();
const snackbarStore = useSnackbarStore();
const { findCenter, timeZoneOf, refresh: refreshCenters } = useCenters();
const authStore = useAuthStore();
const isAdmin = computed(() => authStore.userData.isAdmin);
const centerId = route.params.centerId;
const { activeDays: activeRotationDays, refresh: refreshRotations } = useRotations(centerId);
const { teams, refresh: refreshTeams } = useCenterTeams(centerId);
const { usersGroupedByTeam, teamsTimeline, refresh: refreshMembers } = useTeamMembers(centerId);
const { addTeam, deleteTeam, renameTeam: saveTeamName, updateTeamCyclePosition, updateTeamsOrder } = useTeamActions();
const { smAndDown } = useDisplay();

// Ajout de la computed property pour le nom du centre
const centerName = computed(() => {
  const center = findCenter(centerId);
  return center ? center.name : centerId;
});

// États
const selectedFilter = ref('all');
const searchQuery = ref('');
// Une équipe « placée » a une position dans le cycle (PUT /team/:id/cycle-position écrit aussi cycleStartDate)
const isPlaced = (team) => !!team.cycleStartDate;
const teamSortOptions = [
  { text: 'Ordre', tag: 'order' },
  { text: 'Nom', tag: 'name' },
  { text: 'Membres', tag: 'members' },
  { text: 'Début de cycle', tag: 'cycleStartDate' },
];
const sortBy = ref(teamSortOptions[0]);
const sortDirection = ref('asc');
const addTeamDialog = ref(false);
const cycleDialog = ref(false);
const newTeamName = ref('');
const selectedCycleDay = ref(null);
const cycleSaving = ref(false);
const cycleImpact = ref(null);
const cycleImpactDialog = ref(false);
const selectedTeam = ref(null);
// const minDate = new Date().toISOString().split('T')[0];
const editTeamNameDialog = ref(false);
const editedTeamName = ref('');
const selectedTeamForEdit = ref(null);
const orderedTeams = ref([]);
const reorderDialog = ref(false);
const membersPanel = ref(false);
const selectedTeamForMembers = ref(null);

// Computed properties
const teamFilters = computed(() => [
  { value: 'all', label: 'Toutes', count: teams.value.length },
  { value: 'active', label: 'Placées dans le cycle', count: teams.value.filter(isPlaced).length },
  { value: 'inactive', label: 'Sans position', count: teams.value.filter((team) => !isPlaced(team)).length },
]);

// Le critère de tri choisi (teamSortOptions), dans l'ordre choisi
const compareTeams = (a, b) => {
  switch (sortBy.value?.tag) {
    case 'members':
      return teamMembers.value(a._id).length - teamMembers.value(b._id).length;
    case 'cycleStartDate':
      return new Date(a.cycleStartDate || 0) - new Date(b.cycleStartDate || 0);
    case 'name':
      return String(a.name).localeCompare(String(b.name), 'fr', { numeric: true });
    default:
      return a.order - b.order;
  }
};

const filteredAndSortedTeams = computed(() => {
  let filtered = teams.value;

  if (selectedFilter.value === 'active') {
    filtered = filtered.filter(isPlaced);
  } else if (selectedFilter.value === 'inactive') {
    filtered = filtered.filter((team) => !isPlaced(team));
  }

  if (searchQuery.value) {
    const query = searchQuery.value.toLowerCase();
    filtered = filtered.filter((team) => team.name.toLowerCase().includes(query));
  }

  // Une copie : `sort` modifierait la liste lue par la requête
  const direction = sortDirection.value === 'desc' ? -1 : 1;
  return [...filtered].sort((a, b) => direction * compareTeams(a, b));
});

const teamMembers = computed(() => (teamId) => {
  return usersGroupedByTeam.value.find((team) => team.teamId === teamId)?.users || [];
});

// Frise des équipes (membres passés, actuels et à venir sur ~1 an) ; null tant que non chargée
const timelineWindow = computed(() => teamsTimeline.value?.window ?? null);
const timelineOfTeam = (teamId) =>
  teamsTimeline.value?.teams?.find((team) => String(team.teamId) === String(teamId)) ?? null;

const teamRenforts = computed(() => (teamId) => {
  return usersGroupedByTeam.value.find((team) => team.teamId === teamId)?.renforts || [];
});

const openAddTeamDialog = () => {
  newTeamName.value = '';
  addTeamDialog.value = true;
};

const addNewTeam = async () => {
  if (!newTeamName.value) return;

  try {
    await addTeam(centerId, newTeamName.value);
    snackbarStore.showNotification('Equipe ajoutée', 'onPrimary', 'mdi-check');
    addTeamDialog.value = false;
    newTeamName.value = '';
  } catch (error) {
    console.error("Erreur lors de l'ajout de l'équipe:", error);
    snackbarStore.showError("Erreur lors de l'ajout de l'équipe : " + error.message);
  }
};

const deletionDialog = ref(false);
const deletionImpact = ref(null);
const deletingTeam = ref(false);

const notifyDeletionError = (error) => {
  console.error("Erreur lors de la suppression de l'équipe:", error);
  snackbarStore.showError("Erreur lors de la suppression de l'équipe : " + error.message);
};

// Le premier appel ne change rien : il dit ce que la suppression ferait
const removeTeam = async (teamId) => {
  try {
    deletionImpact.value = await deleteTeam(teamId);
    deletionDialog.value = true;
  } catch (error) {
    notifyDeletionError(error);
  }
};

const confirmTeamDeletion = async () => {
  deletingTeam.value = true;
  try {
    // La fenêtre n'autorise la confirmation d'un manque d'équipes qu'une fois sa case cochée
    await deleteTeam(deletionImpact.value.team._id, {
      confirm: true,
      acknowledgeShortage: Boolean(deletionImpact.value.shortage),
    });
    deletionDialog.value = false;
    snackbarStore.showNotification('Équipe supprimée', 'onPrimary', 'mdi-check');
  } catch (error) {
    notifyDeletionError(error);
  } finally {
    deletingTeam.value = false;
  }
};

// Tuiles du sélecteur : un jour du tour actif avec la vacation correspondante quand elle est connue
const cycleDays = computed(() => {
  const total = cycleLength.value;
  return Array.from({ length: total }, (_, index) => {
    const shift = activeRotationDays.value[index];
    const { startTime, endTime } = shift?.default ?? {};
    return {
      position: index + 1,
      name: shift?.name ?? '',
      isRest: shift?.type === 'rest',
      hours: startTime && endTime ? `${startTime}–${endTime}` : '',
    };
  });
});

// Équipes qui occupent déjà un jour (hors l'équipe éditée) : { position: nom }
const cycleOccupants = computed(() => {
  const occupants = {};
  for (const team of teams.value) {
    if (team._id === selectedTeam.value?._id) continue;
    const position = getCurrentCycleDay(team)?.position;
    if (position) occupants[position] = team.name;
  }
  return occupants;
});

const currentCyclePosition = computed(() =>
  selectedTeam.value ? (getCurrentCycleDay(selectedTeam.value)?.position ?? null) : null,
);

// Équipe qui occupe le jour choisi : elle échangera sa place avec l'équipe éditée
const swapTarget = computed(() => cycleOccupants.value[selectedCycleDay.value] ?? null);

const openCycleDialog = (team) => {
  selectedTeam.value = team;
  selectedCycleDay.value = getCurrentCycleDay(team)?.position ?? null;
  cycleDialog.value = true;
};

const closeCycleDialog = () => {
  cycleDialog.value = false;
  selectedTeam.value = null;
};

// swap : l'équipe qui occupe déjà ce jour prend la place de celle-ci
// confirmed : l'admin a vu l'impact (demandes annulées, entrées désactivées) et force le changement
const saveCyclePosition = async (swap, confirmed = false) => {
  if (!selectedTeam.value || !selectedCycleDay.value) return;

  cycleSaving.value = true;
  try {
    const result = await updateTeamCyclePosition(selectedTeam.value._id, {
      day: selectedCycleDay.value,
      date: Temporal.Now.plainDateISO(centerTimeZone.value).toString(),
      swap,
      confirmed,
    });

    // Des demandes ou entrées seraient affectées : rien n'a été modifié, on demande confirmation
    if (result.needsApproval) {
      cycleImpact.value = result;
      cycleImpactDialog.value = true;
      return;
    }

    cycleImpactDialog.value = false;
    snackbarStore.showNotification(
      result.cancelled || result.withdrawn || result.deactivated
        ? `Position mise à jour : ${result.cancelled} demande(s) annulée(s), ${result.withdrawn} retrait(s), ${result.deactivated} entrée(s) désactivée(s)`
        : 'Position dans le cycle mise à jour',
      'onPrimary',
      'mdi-check',
    );
    cycleDialog.value = false;
    selectedTeam.value = null;
  } catch (error) {
    snackbarStore.showNotification(
      'Erreur lors de la mise à jour de la position : ' + error.message,
      'onError',
      'mdi-alert-circle-outline',
    );
  } finally {
    cycleSaving.value = false;
  }
};

const openEditTeamNameDialog = (team) => {
  selectedTeamForEdit.value = team;
  editedTeamName.value = team.name;
  editTeamNameDialog.value = true;
};

const renameTeam = async () => {
  if (!selectedTeamForEdit.value || !editedTeamName.value) return;

  try {
    await saveTeamName(selectedTeamForEdit.value._id, editedTeamName.value);
    snackbarStore.showNotification("Nom de l'équipe mis à jour", 'onPrimary', 'mdi-check');
    editTeamNameDialog.value = false;
  } catch (error) {
    console.error("Erreur lors de la mise à jour du nom de l'équipe:", error);
    snackbarStore.showError("Erreur lors de la mise à jour du nom de l'équipe : " + error.message);
  }
};

const onDragEnd = async () => {
  try {
    await updateTeamsOrder(orderedTeams.value.map((team) => team._id));
    snackbarStore.showNotification('Ordre des équipes mis à jour', 'onPrimary', 'mdi-sort');
  } catch (error) {
    console.error("Erreur lors de la mise à jour de l'ordre des équipes:", error);
    snackbarStore.showError("Erreur lors de la mise à jour de l'ordre des équipes");
  }
};

const openReorderDialog = () => {
  orderedTeams.value = [...teams.value];
  reorderDialog.value = true;
};

const closeReorderDialog = async () => {
  await onDragEnd();
  reorderDialog.value = false;
};

// Fuseau horaire du centre (Temporal) : « aujourd'hui » et les jours de cycle en dépendent
const centerTimeZone = computed(() => timeZoneOf(centerId));

// Jours du tour de service actif ; 0 si aucun tour n'est actif
const rotationLength = computed(() => activeRotationDays.value.length);

// Longueur du cycle : celle du tour actif ; sans tour, autant de jours que d'équipes (une équipe par jour)
const cycleLength = computed(() => rotationLength.value || teams.value.length);

// Jours écoulés depuis le début de cycle de l'équipe, et longueur du cycle ; null si inconnus
const cycleProgress = (team) => {
  const total = cycleLength.value;
  const startKey = toDateKey(team.cycleStartDate);
  if (!total || !startKey) return null;

  const today = Temporal.Now.plainDateISO(centerTimeZone.value);
  const elapsed = Temporal.PlainDate.from(startKey).until(today, { largestUnit: 'days' }).days;
  return { elapsed, total };
};

// Fonction pour calculer la prochaine date de cycle
const getNextCycleDate = (team) => {
  if (!team.cycleStartDate) return 'Non défini';

  const progress = cycleProgress(team);
  // Le prochain début de cycle suppose un tour de service réel (sinon la longueur n'est qu'une déduction)
  if (!progress || !rotationLength.value) return 'Aucune rotation active';

  const { elapsed, total } = progress;
  const completedCycles = Math.floor(elapsed / total);
  return Temporal.PlainDate.from(toDateKey(team.cycleStartDate))
    .add({ days: (completedCycles + 1) * total })
    .toLocaleString();
};

// Date de début de cycle définie pour l'équipe (affichée même sans rotation active)
const getCycleStartLabel = (team) => {
  const key = toDateKey(team.cycleStartDate);
  return key ? Temporal.PlainDate.from(key).toLocaleString() : 'Non défini';
};

// Jour courant du planning de l'équipe : { position (1-indexé), total } ; null si le cycle n'est pas défini
const getCurrentCycleDay = (team) => {
  const progress = cycleProgress(team);
  if (!progress) return null;

  const { elapsed, total } = progress;
  return { position: (((elapsed % total) + total) % total) + 1, total };
};

// Il faut autant d'équipes que de jours dans le tour de service actif
const teamCountWarning = computed(() => {
  const total = rotationLength.value;
  if (!total || teams.value.length === total) return '';
  return (
    `Le centre a ${teams.value.length} équipe(s) pour un tour de service actif de ${total} jour(s) : ` +
    "il faut autant d'équipes que de jours pour que chaque jour du tour soit assuré."
  );
});

const gridDialog = ref(false);
const gridTeamId = ref(null);
const gridTeamName = ref('');
const gridTitle = computed(() => (gridTeamName.value ? `Grille · ${gridTeamName.value}` : 'Grille'));

const openGrid = (team) => {
  gridTeamId.value = team._id;
  gridTeamName.value = team.name;
  gridDialog.value = true;
};

const onGridChange = ({ teamName }) => {
  gridTeamName.value = teamName;
};

const openMembersPanel = (team) => {
  selectedTeamForMembers.value = team;
  membersPanel.value = true;
};

onMounted(async () => {
  try {
    await Promise.all([refreshTeams(true), refreshMembers(true), refreshRotations(true), refreshCenters(true)]);
    orderedTeams.value = [...teams.value];
  } catch (error) {
    console.error('Erreur lors du chargement des données:', error);
    snackbarStore.showError('Erreur lors du chargement des données');
  }
});
</script>

<style scoped>
/* Petit bouton flottant : 40 px de large contre 56 px pour le principal ; 12 px de marge Vuetify + 8 px les centrent sur le même axe */
.center-fab--small :deep(.v-fab__container) {
  margin-inline-end: 20px;
}

.v-card {
  transition: transform 0.2s;
}

.search-field {
  max-width: 300px;
}

/* Styles pour le glisser-déposer */
.ghost {
  opacity: 0.8;
  border: 1px dashed rgba(var(--v-theme-onBackground), 0.1) !important;
}

div .sortable-drag {
  background-color: blue !important;
  opacity: 0 !important;
  cursor: grabbing;
}

/* .fade-move{
  transition: all 0.2s cubic-bezier(0.55, 0, 0.1, 1);
  
}
.fade-enter-active,
.fade-leave-active {
  transition: all 0.2s cubic-bezier(0.55, 0, 0.1, 1);
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
  transform: scaleY(0.01) translate(30px, 0);
}

.fade-leave-active {
  position: absolute;
} */

/* Style pour l'icône de glisser-déposer */
.mdi-drag {
  cursor: grab;
  opacity: 0.5;
  transition: opacity 0.2s;
}

.mdi-drag:hover {
  opacity: 1;
}
</style>
