<template>
  <v-container>
    <MainTitle v-if="!embedded" title="Liste des utilisateurs" subtitle="Gérer et organiser les membres">
      <template #actions>
        <v-select
          v-if="authStore.userData.adminType === 'master'"
          v-model="selectedCenterId"
          :items="centers"
          :item-props="
            (center) => ({
              title: center.name,
              subtitle: center.oaci,
            })
          "
          item-value="_id"
          label="Sélectionner un centre"
          variant="solo-filled"
          rounded="xl"
          class=""
          flat
          min-width="200px"
          max-width="300px"
          clearable
          @update:model-value="handleCenterChange"
        />
      </template>
    </MainTitle>

    <v-row class="justify-space-between align-center mb-4">
      <v-col cols="12" md="6">
        <v-chip-group v-model="selectedFilter" column variant="flat" color="onBackground">
          <v-chip variant="text" rounded="lg" value="all"> Tous </v-chip>
          <v-chip variant="text" color="tertiary" rounded="lg" value="admin"> Administrateurs </v-chip>
          <v-chip variant="text" rounded="lg" value="user"> Utilisateurs </v-chip>
          <v-chip variant="text" rounded="lg" value="pending"> En attente </v-chip>
          <v-chip v-if="authStore.userData.isAdmin" variant="text" rounded="lg" value="inactive"> Désactivés </v-chip>
        </v-chip-group>
      </v-col>

      <v-col cols="12" md="6" class="d-flex justify-end">
        <v-text-field
          v-model="searchQuery"
          label="Rechercher un utilisateur"
          prepend-inner-icon="mdi-magnify"
          variant="solo"
          flat
          rounded="xl"
          single-line
          hide-details
          density="compact"
          class="search-field w-100"
          style="max-width: 360px;"
          clearable
        />
      </v-col>
    </v-row>

    <v-row>
      <div v-if="isLoading || !showUserList">
        <Loading />
      </div>
      <v-col
        v-else-if="!sortedAndFilteredUsers.length"
        cols="12"
        class="d-flex flex-column align-center ga-4 py-8 text-medium-emphasis"
      >
        <UndrawTeam class="art-illustration art-illustration--static" style="width: 240px" />
        <span>Aucun utilisateur trouvé</span>
      </v-col>
      <v-col
        v-for="user in sortedAndFilteredUsers"
        v-else
        :key="user._id"
        cols="12"
        md="6"
        lg="4"
        :class="smAndDown ? 'pa-0' : ''"
      >
        <UserCard
          :user="user"
          @click="openUserDialog(user._id)"
          @approve="approveUser"
          @make-admin="makeAdmin"
          @remove-admin="removeAdmin"
          @assign-center="openCenterDialog"
          @delete="deleteUser"
        />
      </v-col>
    </v-row>

    <!-- User Details Dialog -->
    <UserCardDetails
      v-model="userDialog"
      :user-id="selectedUser"
      @make-admin="makeAdmin"
      @remove-admin="removeAdmin"
      @assign-center="openCenterDialog"
      @delete="deleteUser"
      @deactivate="deactivateUser"
      @reactivate="reactivateUser"
    />
    <UserDeactivationDialog
      v-model="deactivationDialog"
      :impact="deactivationImpact"
      :loading="deactivating"
      @confirm="confirmDeactivation"
    />
    <ConfirmationDialog
      v-model="lastAdminDialog"
      title="Retirer le dernier administrateur ?"
      :text="lastAdminText"
      icon="mdi-shield-alert-outline"
      confirm-text="Retirer quand même"
      confirm-color="error"
      @confirm="confirmLastAdminRemoval"
    />
    <CenterAssignmentDialog
      v-model="assignmentDialog"
      :impact="assignmentImpact"
      :loading="assigning"
      @confirm="confirmAssignment"
    />
    <UserDeletionDialog
      v-model="deletionDialog"
      :impact="deletionImpact"
      :loading="deleting"
      @confirm="confirmDeletion"
    />
    <!-- 
    Center Assignment Dialog -->
    <AssignCenterDialog
      v-model="centerDialog"
      :user-id="selectedUser"
      @center-assigned="assignCenter"
    />
  </v-container>
</template>

<script setup>
import { storeToRefs } from 'pinia';
import { useCenterStore } from '@/stores/centerStore';
import { useUserStore } from '@/stores/userStore';
import { useSnackbarStore } from '@/stores/snackbarStore';
import { useTeamStore } from '@/stores/teamStore';
import { useAuthStore } from '@/stores/authStore';
import { useDisplay } from 'vuetify';
// import ListHeader from '@/components/common/ListHeader.vue';
import UserCard from '@/components/Users/UserCard.vue';
import UserCardDetails from '@/components/Users/UserCardDetails.vue';
import AssignCenterDialog from '@/components/Users/AssignCenterDialog.vue';
import UserDeletionDialog from '@/components/Users/UserDeletionDialog.vue';
import CenterAssignmentDialog from '@/components/Users/CenterAssignmentDialog.vue';
import UserDeactivationDialog from '@/components/Users/UserDeactivationDialog.vue';

// Liste des utilisateurs, ou fenêtre de la page d'un centre (`centerId` : les membres de ce centre, sans titre ni choix de centre)
const props = defineProps({
  centerId: {
    type: String,
    default: undefined,
  },
  embedded: {
    type: Boolean,
    default: false,
  },
});

const centerStore = useCenterStore();
const teamStore = useTeamStore();
const authStore = useAuthStore();
const userStore = useUserStore();
const snackbarStore = useSnackbarStore();
const { smAndDown } = useDisplay();

const centerDialog = ref(false);
const selectedFilter = ref('all');
const selectedUser = ref('');
const sortBy = ref('');
const sortDirection = ref('asc');
const searchQuery = ref('');
const selectedCenterId = ref(null);
const userDialog = ref(false);
const showUserList = ref(false);
const isLoading = ref(false);

// import { defineAsyncComponent } from 'vue'

// const AsyncUserCard = defineAsyncComponent({
//   loader: () => import('@/components/Users/UserCard.vue'),
//   loadingComponent: () => import('@/components/common/Loaders/Loading.vue'),
//   delay: 0,

// })

// const isMasterAdmin = computed(() => authStore.userData.isAdmin && authStore.userData.adminType === 'master');
// const isLocalAdmin = computed(() => authStore.userData.isAdmin && authStore.userData.adminType === 'local');
const { centers } = storeToRefs(centerStore);
const { managedUsers: users } = storeToRefs(userStore);
// const sortOptions = [
//   { text: 'Prénom', sortValue: 'name' },
//   { text: 'Nom', sortValue: 'lastName' },
//   { text: 'Email', sortValue: 'email' },
//   { text: 'Statut', sortValue: 'status' },
//   { text: 'Date d\'inscription', sortValue: 'createdAt' },
// ];

const filteredUsers = computed(() => {
  let filtered = users.value;
  if (!users.value) return [];

  // Un centre imposé, sinon celui de l'utilisateur sauf pour l'administrateur principal
  const scopeCenterId =
    props.centerId ?? (authStore.userData.adminType !== 'master' ? authStore.userData.centerId : null);
  if (scopeCenterId) {
    filtered = filtered.filter((user) => user.centerId === scopeCenterId);
  }

  if (selectedFilter.value === 'admin') {
    filtered = filtered.filter((user) => user.isAdmin);
  } else if (selectedFilter.value === 'pending') {
    filtered = filtered.filter((user) => user.status === 'pending');
  } else if (selectedFilter.value === 'user') {
    filtered = filtered.filter((user) => !user.isAdmin);
  } else if (selectedFilter.value === 'inactive') {
    filtered = filtered.filter((user) => user.isActive === false);
  }

  if (searchQuery.value) {
    const query = searchQuery.value.toLowerCase().trim();
    filtered = filtered.filter((user) => {
      const center = getCenterById(user.centerId);
      const haystack = [user.name, user.lastName, user.email, center?.name, center?.OACI || center?.oaci]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();

      return haystack.includes(query);
    });
  }

  return filtered;
});

const sortedAndFilteredUsers = computed(() => {
  const sortKey = sortBy.value?.sortValue;
  if (!sortKey) return filteredUsers.value;

  return [...filteredUsers.value].sort((a, b) => {
    let comparison = 0;

    if (sortKey === 'createdAt') {
      comparison = new Date(a[sortKey]).getTime() - new Date(b[sortKey]).getTime();
    } else {
      comparison = String(a[sortKey] ?? '').localeCompare(String(b[sortKey] ?? ''), 'fr');
    }

    return sortDirection.value === 'asc' ? comparison : -comparison;
  });
});

const getCenterById = (centerId) => {
  return centers.value.find((center) => center._id === centerId) || null;
};

const openCenterDialog = (userId) => {
  console.log(userId);
  selectedUser.value = userId;
  centerDialog.value = true;
};

const assignmentDialog = ref(false);
const assignmentImpact = ref(null);
const assignmentRequest = ref(null);
const assigning = ref(false);

// Sans confirmation, le serveur n'applique le changement que s'il n'annule rien et ne retire aucun rôle
const sendAssignment = async ({ userId, centerId }, { confirm = false } = {}) => {
  assigning.value = true;
  try {
    const result = await userStore.assignCenter(userId, centerId, { confirm });
    if (result?.needsApproval) {
      assignmentRequest.value = { userId, centerId };
      assignmentImpact.value = result;
      assignmentDialog.value = true;
      return;
    }
    assignmentDialog.value = false;
    snackbarStore.showNotification('Centre assigné', 'onSuccess', 'mdi-check-circle');
  } catch (error) {
    console.error('Error assigning center:', error);
    snackbarStore.showNotification(error.message || "Erreur lors de l'assignation du centre", 'onError', 'mdi-alert-circle');
  } finally {
    assigning.value = false;
  }
};

const assignCenter = (request) => sendAssignment(request);
const confirmAssignment = () => sendAssignment(assignmentRequest.value, { confirm: true });

const deletionDialog = ref(false);
const deletionImpact = ref(null);
const deleting = ref(false);

// Premier appel : rien n'est supprimé, le serveur dit ce qui le serait ; la suppression n'a lieu qu'après la confirmation
const deleteUser = async (user) => {
  try {
    const result = await userStore.deleteUser(user._id);
    userDialog.value = false;
    deletionImpact.value = result.impact;
    deletionDialog.value = true;
  } catch (error) {
    console.error('Error previewing user deletion:', error);
    snackbarStore.showNotification(error.message || 'Erreur lors de la suppression', 'onError', 'mdi-alert-circle');
  }
};

const confirmDeletion = async () => {
  deleting.value = true;
  try {
    await userStore.deleteUser(deletionImpact.value.user._id, { confirm: true });
    deletionDialog.value = false;
    snackbarStore.showNotification('Utilisateur supprimé', 'onSuccess', 'mdi-check-circle');
  } catch (error) {
    console.error('Error deleting user:', error);
    snackbarStore.showNotification(error.message || 'Erreur lors de la suppression', 'onError', 'mdi-alert-circle');
  } finally {
    deleting.value = false;
  }
};

const deactivationDialog = ref(false);
const deactivationImpact = ref(null);
const deactivating = ref(false);

// Comme la suppression : le premier appel ne change rien et dit ce que la désactivation ferait
const deactivateUser = async (user) => {
  try {
    const result = await userStore.deactivateUser(user._id);
    userDialog.value = false;
    deactivationImpact.value = result.impact;
    deactivationDialog.value = true;
  } catch (error) {
    console.error('Error previewing user deactivation:', error);
    snackbarStore.showNotification(error.message || 'Erreur lors de la désactivation', 'onError', 'mdi-alert-circle');
  }
};

const confirmDeactivation = async () => {
  deactivating.value = true;
  try {
    await userStore.deactivateUser(deactivationImpact.value.user._id, { confirm: true });
    deactivationDialog.value = false;
    snackbarStore.showNotification('Compte désactivé', 'onSuccess', 'mdi-check-circle');
  } catch (error) {
    console.error('Error deactivating user:', error);
    snackbarStore.showNotification(error.message || 'Erreur lors de la désactivation', 'onError', 'mdi-alert-circle');
  } finally {
    deactivating.value = false;
  }
};

const reactivateUser = async (user) => {
  try {
    await userStore.reactivateUser(user._id);
    snackbarStore.showNotification('Compte réactivé', 'onSuccess', 'mdi-check-circle');
  } catch (error) {
    console.error('Error reactivating user:', error);
    snackbarStore.showNotification(error.message || 'Erreur lors de la réactivation', 'onError', 'mdi-alert-circle');
  }
};

const makeAdmin = async (user) => {
  try {
    await userStore.makeAdmin(user._id);
    snackbarStore.showNotification('Statut admin octroyé', 'onSuccess', 'mdi-check-circle');
  } catch (error) {
    console.error('Error making user admin:', error);
    snackbarStore.showNotification("Erreur lors de l'octroi du statut admin", 'onError', 'mdi-alert-circle');
  }
};

// Le serveur demande une confirmation pour le dernier administrateur d'un centre
const lastAdminDialog = ref(false);
const lastAdminWarning = ref(null);
const lastAdminText = computed(() =>
  lastAdminWarning.value ? `${lastAdminWarning.value.user.name} : ${lastAdminWarning.value.message}` : '',
);

const removeAdmin = async (user, { confirm = false } = {}) => {
  try {
    const result = await userStore.removeAdmin(user._id, { confirm });
    if (result?.needsApproval) {
      lastAdminWarning.value = result;
      lastAdminDialog.value = true;
      return;
    }
    snackbarStore.showNotification('Statut admin retiré', 'onSuccess', 'mdi-check-circle');
  } catch (error) {
    console.error('Error removing user admin:', error);
    snackbarStore.showNotification(
      'Erreur lors de la suppression du statut admin ' + error.message,
      'onError',
      'mdi-alert-circle',
    );
  }
};

const confirmLastAdminRemoval = () => removeAdmin(lastAdminWarning.value.user, { confirm: true });

const approveUser = async (user) => {
  try {
    await userStore.approvePendingUser(user._id);
    snackbarStore.showNotification('Utilisateur approuvé', 'onSuccess', 'mdi-check-circle');
  } catch (error) {
    console.error('Error approving user:', error);
    snackbarStore.showNotification("Erreur lors de l'approbation", 'onError', 'mdi-alert-circle');
  }
};

const openUserDialog = (userId) => {
  console.log(userId);
  selectedUser.value = userId;
  userDialog.value = true;
};

const handleCenterChange = async (centerId) => {
  try {
    if (centerId) {
      await teamStore.fetchCenterTeams(centerId);
      await userStore.fetchUsersByCenter(centerId);
    } else {
      await userStore.fetchUsers();
    }
    snackbarStore.showNotification('Utilisateurs chargés', 'onSuccess', 'mdi-check-circle');
  } catch (error) {
    console.error('Erreur lors du chargement des utilisateurs:', error);
    snackbarStore.showNotification('Erreur lors du chargement des utilisateurs', 'onError', 'mdi-alert-circle');
  }
};

onMounted(async () => {
  isLoading.value = true;
  try {
    if (props.centerId) {
      await userStore.fetchUsersByCenter(props.centerId);
      selectedCenterId.value = props.centerId;
    } else if (authStore.userData.adminType === 'master') {
      await userStore.fetchUsers();
      selectedCenterId.value = null;
    } else {
      console.log(authStore.userData.centerId);
      await userStore.fetchUsersByCenter(authStore.userData.centerId);
      selectedCenterId.value = authStore.userData.centerId;
    }
    snackbarStore.showNotification('Données chargées', 'onPrimary', 'mdi-check');
    isLoading.value = false;
    setTimeout(() => {
      showUserList.value = true;
    }, 500);
  } catch (error) {
    console.error('Error fetching initial data:', error);
    snackbarStore.showNotification(
      'Erreur lors du chargement des données : ' + error.message,
      'onError',
      'mdi-alert-circle',
    );
  }
});
</script>

<style scoped></style>
