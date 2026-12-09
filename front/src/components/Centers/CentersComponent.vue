<template>
  <v-container>
    <MainTitle title="Liste des centres" subtitle="Gérer et organiser les centres">
      <template #actions>
        <v-btn
          color="onBackground"
          height="48px"
          style="border-radius: 16px !important"
          class="px-4 add-center-btn"
          prepend-icon="mdi-plus"
          @click="openAddCenterDialog"
        >
          Ajouter un centre
        </v-btn>
      </template>
    </MainTitle>

    <!-- Les filtres de toutes les listes (FilterChipGroup, comme la page des demandes), avec le tri et la recherche -->
    <FilterChipGroup
      v-model="selectedFilter"
      v-model:sort="sortBy"
      v-model:sort-order="sortOrder"
      v-model:search="searchQuery"
      :filters="centerFilters"
      :sort-options="sortOptions"
      searchable
      search-label="Rechercher un centre"
      class="mb-4"
    />

    <v-row>
      <v-col cols="12" class="d-flex justify-space-between align-center">
        <v-progress-circular v-if="isLoading" indeterminate color="primary" class="d-flex justify-center" />
      </v-col>
      <v-col v-for="center in filteredAndSortedCenters" :key="center._id" cols="12" md="6" lg="4" height="100%">
        <v-card class="pa-0 ma-0" variant="flat" height="100%" @click="navigateToTeams(center._id)">
          <v-card-item class="pa-0 ma-0 pr-2 pl-4 mt-2 d-flex justify-space-between align-start">
            <v-card-title>
              <span class="text-title-large">{{ center.name }}</span>
            </v-card-title>
            <v-card-subtitle>
              <span class="text-body-large">{{ center.OACI }}</span>
            </v-card-subtitle>
            <template #append>
              <v-menu color="onBackground" rounded="lg">
                <template #activator="{ props }">
                  <v-btn icon variant="text" v-bind="props" @click.stop>
                    <v-icon>mdi-dots-vertical</v-icon>
                  </v-btn>
                </template>
                <v-list color="onBackground" bg-color="onBackground" rounded="xl" class="pa-4">
                  <v-list-item rounded="lg" @click.stop="removeCenter(center._id)">
                    <v-list-item-title class="text-onError"> Supprimer le centre </v-list-item-title>
                  </v-list-item>
                  <v-list-item rounded="lg" @click.stop="">
                    <v-list-item-title>Modifier le tour de service</v-list-item-title>
                  </v-list-item>
                </v-list>
              </v-menu>
            </template>
          </v-card-item>
          <v-card-subtitle>
            <v-row>
              <v-col>
                <strong>Admins:</strong>
                <v-chip
                  v-for="admin in adminsByCenter[center._id]"
                  :key="admin._id"
                  class="ml-1"
                  color="onBackground"
                  size="small"
                  rounded="lg"
                >
                  {{ admin.name }} {{ admin.lastName }}
                </v-chip>
              </v-col>
              <v-col> <strong>Membres:</strong> {{ usersCountByCenter[center._id] }} </v-col>
            </v-row>
          </v-card-subtitle>
          <v-card-text>
            <strong>Tour de service actif:</strong>
            <v-chip
              v-if="activeRotationOfCenter(center._id)"
              color="onBackground"
              size="small"
              rounded="lg"
              class="ml-1"
            >
              {{ activeRotationOfCenter(center._id).name }}
            </v-chip>
            <span v-else class="text-medium-emphasis">Aucun tour de service actif</span>
          </v-card-text>
        </v-card>
      </v-col>
    </v-row>

    <BaseDialog icon="mdi-airport" v-model="addDialog" title="Ajouter un centre">
      <v-form ref="form" v-model="isFormValid" @submit.prevent="saveCenter">
        <v-card-text class="pa-0 my-6">
          <v-text-field
            v-model="newCenter.name"
            variant="outlined"
            rounded="xl"
            label="Nom du centre"
            :rules="[
              (v) => !!v || 'Le nom du centre est requis',
              (v) => v.length >= 2 || 'Le nom doit contenir au moins 2 caractères',
              (v) => v.length <= 50 || 'Le nom ne doit pas dépasser 50 caractères',
              (v) =>
                !centers.some((c) => c.name.toLowerCase() === v.toLowerCase()) || 'Un centre avec ce nom existe déjà',
            ]"
            required
          />

          <v-text-field
            v-model="oaciModel"
            variant="underlined"
            :rules="[
              (v) => !!v || 'L\'indicateur OACI est requis',
              (v) => v.length <= 4 || 'Maximum 4 caractères',
              (v) => /^[A-Z0-9]*$/.test(v) || 'Uniquement lettres majuscules et chiffres',
              (v) =>
                !centers.some((c) => c.OACI?.toLowerCase() === v.toLowerCase()) ||
                'Un centre avec ce code OACI existe déjà',
            ]"
            counter="4"
            maxlength="4"
            label="Indicateur OACI"
            required
          />

          <v-select
            v-model="newCenter.type"
            :items="centerTypes"
            item-title="name"
            item-value="value"
            label="Type de centre"
            variant="underlined"
            :rules="[(v) => !!v || 'Le type de centre est requis']"
            required
          />

          <v-text-field
            v-model.number="newCenter.numberOfTeams"
            variant="underlined"
            type="number"
            :rules="[
              (v) => !!v || 'Le nombre d\'équipes est requis',
              (v) => v > 0 || 'Le nombre d\'équipes doit être supérieur à 0',
              (v) => v <= 50 || 'Le nombre d\'équipes ne doit pas dépasser 50',
            ]"
            label="Nombre d'équipes"
            required
          />
        </v-card-text>
      </v-form>

      <template #actions>
        <v-btn variant="text" color="primary" @click="addDialog = false"> Annuler </v-btn>
        <v-spacer />
        <v-btn variant="text" color="primary" :disabled="!isFormValid" @click="saveCenter"> Enregistrer </v-btn>
      </template>
    </BaseDialog>
  </v-container>
</template>

<script setup>
import { useQuery } from '@pinia/colada';
import { useCenters, useCenterActions } from '@/queries/centers';
import { centerService } from '@/services/centerService';
import { useSnackbarStore } from '@/stores/snackbarStore.js';

const router = useRouter();
const { centers, isLoading, refresh: refreshCenters } = useCenters();
const { createCenter, deleteCenter } = useCenterActions();
const snackbarStore = useSnackbarStore();

// Les chiffres de l'administration, que seule cette page affiche
const adminData = (key, load) => {
  const query = useQuery({ key, query: load });
  return { data: computed(() => query.data.value ?? {}), refresh: query.refresh };
};
const { data: usersCountByCenter, refresh: refreshCounts } = adminData(['centers', 'user-counts'], () =>
  centerService.fetchUsersCountByCenter(),
);
const { data: adminsByCenter, refresh: refreshAdmins } = adminData(['centers', 'admins'], () =>
  centerService.fetchAdminsByCenter(),
);
// Rangé avec les tours de service : leurs écritures le périment aussi
const { data: activeRotations, refresh: refreshActiveRotations } = adminData(['rotations', 'all-active'], () =>
  centerService.fetchActiveRotations(),
);

// Le type de chaque filtre (Center.type) ; le nombre affiché sur chaque chip est celui des centres de ce type
const CENTER_FILTERS = [
  { value: 'all', label: 'Tous' },
  { value: 'app', label: 'Approches' },
  { value: 'crna', label: 'CRNAs' },
  { value: 'other', label: 'Autres' },
];
const sortOptions = [
  { text: 'Nom', tag: 'name' },
  { text: 'Indicateur OACI', tag: 'OACI' },
  { text: 'Nombre de membres', tag: 'members' },
];
const sortBy = ref(sortOptions[0]);
const sortOrder = ref('asc');
const selectedFilter = ref('all');
const searchQuery = ref('');
const addDialog = ref(false);

const newCenter = ref({
  name: '',
  OACI: '',
  type: '',
  adminId: null,
  numberOfTeams: 12,
});

const centerTypes = ref([
  { name: 'Approche', value: 'app' },
  { name: 'CRNA', value: 'crna' },
  { name: 'Autre', value: 'other' },
]);

const oaciModel = computed({
  get: () => newCenter.value.OACI,
  set: (val) => {
    newCenter.value.OACI = (val || '').toUpperCase();
  },
});

const activeRotationOfCenter = computed(() => (centerId) => activeRotations.value[centerId]);

const centerFilters = computed(() =>
  CENTER_FILTERS.map(({ value, label }) => ({
    value,
    label,
    count: value === 'all' ? centers.value.length : centers.value.filter((center) => center.type === value).length,
  })),
);

// Le critère de tri choisi (sortOptions), dans l'ordre choisi
const compareCenters = (a, b) => {
  if (sortBy.value?.tag === 'members') {
    return (usersCountByCenter.value?.[a._id] ?? 0) - (usersCountByCenter.value?.[b._id] ?? 0);
  }
  const key = sortBy.value?.tag ?? 'name';
  return String(a[key] ?? '').localeCompare(String(b[key] ?? ''), 'fr');
};

const filteredAndSortedCenters = computed(() => {
  let filtered = centers.value;

  if (selectedFilter.value !== 'all') {
    filtered = filtered.filter((center) => center.type === selectedFilter.value);
  }

  if (searchQuery.value) {
    const searchLower = searchQuery.value.toLowerCase();
    filtered = filtered.filter(
      (center) =>
        center.name.toLowerCase().includes(searchLower) || center.admin?.name?.toLowerCase().includes(searchLower),
    );
  }

  // Une copie : `sort` modifierait la liste lue par la requête
  const direction = sortOrder.value === 'desc' ? -1 : 1;
  return [...filtered].sort((a, b) => direction * compareCenters(a, b));
});

const isFormValid = ref(false);
const form = ref(null);

const saveCenter = async () => {
  const { valid } = await form.value.validate();
  if (!valid) return;

  try {
    await createCenter(newCenter.value);
    addDialog.value = false;
    newCenter.value = { name: '', OACI: '', type: '', adminId: null, numberOfTeams: 12 };
    form.value.reset();
  } catch (error) {
    snackbarStore.showError(error.message);
    console.error('Erreur lors de la sauvegarde du centre:', error);
  }
};

const removeCenter = async (centerId) => {
  try {
    await deleteCenter(centerId);
    snackbarStore.showNotification('Centre supprimé', 'onSuccess', 'mdi-check-circle');
  } catch (error) {
    snackbarStore.showError(error.message);
    console.error('Erreur lors de la suppression du centre:', error);
  }
};

const openAddCenterDialog = () => {
  newCenter.value = { name: '', OACI: '', type: '', adminId: null, numberOfTeams: 12 };
  addDialog.value = true;
  form.value?.reset();
};

const navigateToTeams = (centerId) => {
  router.push({ path: `/center/${centerId}/teams` });
};

onMounted(async () => {
  try {
    // `true` : une erreur est levée, pour être signalée ici
    await Promise.all(
      [refreshCenters, refreshCounts, refreshAdmins, refreshActiveRotations].map((refresh) => refresh(true)),
    );
    snackbarStore.showNotification('Données chargées', 'onPrimary', 'mdi-check');
  } catch {
    snackbarStore.showError('Erreur lors du chargement des données');
  }
});
</script>

<style scoped>
.v-card {
  transition: transform 0.2s;
}

.add-center-btn {
  box-shadow:
    0 4px 20px rgba(0, 0, 0, 0.096),
    0 0 0 1px rgba(255, 255, 255, 0.007),
    0 4px 8px rgba(0, 0, 0, 0.048);
}
</style>
