<template>
  <v-container>
    <MainTitle title="Nouvelles inscriptions" subtitle="Gérer les nouvelles inscriptions">
      <template #actions>
        <CenterPicker v-model="selectedCenterId" @update:model-value="handleCenterChange" />
      </template>
    </MainTitle>

    <div v-if="!pendingUsers.length" class="d-flex flex-column align-center ga-4 py-8">
      <UndrawAllChecked class="art-illustration art-illustration--static" style="width: 240px" />
      <span class="text-medium-emphasis text-title-small">Aucune candidature en attente</span>
    </div>

    <v-row>
      <v-col v-for="user in pendingUsers" :key="user._id" cols="12">
        <v-card class="pa-2" variant="flat" color="surface">
          <v-card-item>
            <v-card-title class="d-flex justify-space-between align-center">
              <div class="d-flex align-center">
                <UserAvatar :size="40" :user="user" :letter-count="2" :ring="false" color="primary" class="mr-2" />
                <div class="d-flex flex-column">
                  <div style="line-height: 1.2" class="text-body-large">
                    {{ fullName(user) }}
                  </div>
                  <div style="line-height: 1.2" class="text-body-small text-medium-emphasis">
                    {{ user.email }}
                  </div>
                </div>
              </div>
            </v-card-title>
          </v-card-item>
          <v-card-text class="pt-0">
            <div class="d-flex flex-column ga-2">
              <div>
                <span class="">{{ userCenter(user) }}</span>
              </div>
              <div>
                <span class="text-primary font-weight-bold">{{ userCurrentTeam(user) }}</span>
              </div>
            </div>
          </v-card-text>
          <v-card-actions class="pt-0 ga-4 d-flex flex-wrap justify-end">
            <v-spacer />
            <v-btn variant="text" @click="rejectUser(user)"> Supprimer </v-btn>
            <v-btn color="primary" variant="tonal" rounded="lg" prepend-icon="mdi-check" @click="approveUser(user)">
              Approuver l'inscription
            </v-btn>
          </v-card-actions>
        </v-card>
      </v-col>
    </v-row>

    <!-- Confirmation Dialog -->
    <ConfirmationDialog
      v-model="confirmDialog"
      :title="'Confirmation d\'action'"
      :text="confirmMessage"
      @confirm="handleConfirmAction"
      @cancel="confirmDialog = false"
    />
  </v-container>
</template>

<script setup>
import { useUserActions, useUserList } from '@/queries/users';
import { useSnackbarStore } from '@/stores/snackbarStore';
import { useAuthStore } from '@/stores/authStore';
import { useAllTeams, useMyCenterTeams } from '@/queries/teams';
import { useCenters } from '@/queries/centers';
import { sameId } from '@/utils/ids';
import { fullName } from '@/utils/names';

const snackbarStore = useSnackbarStore();
const authStore = useAuthStore();
const { centers, refresh: refreshCenters } = useCenters();

const confirmDialog = ref(false);
const confirmMessage = ref('');
const confirmAction = ref('');
const selectedUser = ref(null);
// `null` : tous les centres (administrateur principal)
const selectedCenterId = ref(authStore.isMaster ? null : authStore.userData.centerId);
const { users: listedUsers, refresh: refreshUsers } = useUserList(() => selectedCenterId.value ?? 'all');
const { approvePendingUser, deletePendingUser } = useUserActions();
const { teams: allTeams } = useAllTeams();
const { teams: myTeams } = useMyCenterTeams();
const teams = computed(() => (authStore.isMaster ? allTeams.value : myTeams.value));

const pendingUsers = computed(() => {
  let users = listedUsers.value.filter((user) => user.registrationStatus === 'pending');

  // Si c'est un admin local, ne montrer que les utilisateurs de son centre
  if (!authStore.isMaster) {
    users = users.filter((user) => sameId(user.centerId, authStore.userData.centerId));
  }
  // Si un centre est sélectionné, filtrer par ce centre
  else if (selectedCenterId.value) {
    users = users.filter((user) => sameId(user.centerId, selectedCenterId.value));
  }

  return users;
});

const userCurrentTeam = computed(() => (user) => {
  if (user.currentTeam) {
    const team = teams.value?.find((team) => sameId(team, user.currentTeam.teamId));
    return team ? 'Équipe ' + team.name : 'Équipe inconnue';
  } else {
    return 'Aucune équipe';
  }
});

const userCenter = computed(() => (user) => {
  if (user.centerId) {
    const center = centers.value?.find((center) => sameId(center, user.centerId));
    return center ? center.name : 'Centre inconnu';
  } else {
    return 'Aucun centre';
  }
});

const approveUser = (user) => {
  selectedUser.value = user;
  confirmAction.value = 'approve';
  confirmMessage.value = `Êtes-vous sûr de vouloir approuver la candidature de ${user.name} ${user.lastName} ?`;
  confirmDialog.value = true;
};

const rejectUser = (user) => {
  selectedUser.value = user;
  confirmAction.value = 'reject';
  confirmMessage.value = `Êtes-vous sûr de vouloir rejeter la candidature de ${user.name} ${user.lastName} ?`;
  confirmDialog.value = true;
};

const handleConfirmAction = async () => {
  if (!selectedUser.value) return;

  try {
    if (confirmAction.value === 'approve') {
      await approvePendingUser(selectedUser.value._id);
      snackbarStore.showSuccess('Inscription approuvée');
    } else {
      await deletePendingUser(selectedUser.value._id);
      snackbarStore.showSuccess('Inscription rejetée');
    }
  } catch (error) {
    console.error("Erreur lors de l'action:", error);
    snackbarStore.showError('Erreur lors ' + (confirmAction.value === 'approve' ? "de l'approbation" : 'du rejet'));
  } finally {
    confirmDialog.value = false;
    selectedUser.value = null;
  }
};

const handleCenterChange = async () => {
  try {
    await refreshUsers(true);
    snackbarStore.showSuccess('Utilisateurs chargés');
  } catch (error) {
    console.error('Erreur lors du chargement des utilisateurs:', error);
    snackbarStore.showError('Erreur lors du chargement des utilisateurs');
  }
};

onMounted(async () => {
  try {
    await Promise.all([refreshUsers(true), refreshCenters(true)]);

    snackbarStore.showSuccess('Données chargées');
  } catch (error) {
    console.error('Erreur lors du chargement des données:', error);
    snackbarStore.showError('Erreur lors du chargement des données');
  }
});
</script>

<style scoped></style>
