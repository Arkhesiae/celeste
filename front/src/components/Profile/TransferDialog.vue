<template>
  <BaseDialog v-model="modelValue" title="Faire un virement" icon="mdi-transfer" :max-width="500">
    <v-form @submit.prevent="confirmTransfer">
      <div class="d-flex align-center w-100 flex-column ga-6">
        <div class="d-flex align-center w-100">
          <v-number-input
            v-model="transferAmount"
            variant="underlined"
            elevation="0"
            reverse
            control-variant="split"
            label=""
            rounded="xl"
            :hide-input="false"
            :min="0"
            :rules="[(v) => v > 0 || 'Le montant doit être supérieur à 0']"
          />
        </div>
        <div class="d-flex align-center w-100">
          <v-autocomplete
            v-model="transferRecipient"
            :items="availableUsers"
            :item-title="getUserFullName"
            item-value="_id"
            label="Destinataire"
            elevation="0"
            color="surfaceContainerHighest"
            rounded="xl"
            :loading="isLoadingUsers"
            :rules="[(v) => !!v || 'Le destinataire est requis']"
            class="mb-4"
          >
            <template #item="{ props, item }">
              <v-list-item v-bind="props" :title="getUserFullName(item)" :subtitle="getUserSubtitle(item)">
                <template #prepend>
                  <v-avatar size="32" color="primary">
                    {{ getUserFullName(item).charAt(0) }}
                  </v-avatar>
                </template>
              </v-list-item>
            </template>
          </v-autocomplete>
        </div>
      </div>
    </v-form>

    <template #actions>
      <v-btn color="onBackground" variant="text" :disabled="isLoading" @click="closeDialog">Annuler</v-btn>
      <v-spacer />
      <v-btn color="primary" :loading="isLoading" @click="confirmTransfer">Confirmer</v-btn>
    </template>
  </BaseDialog>
</template>

<script setup>
import { useSnackbarStore } from '@/stores/snackbarStore.js';
import { useAuthStore } from '@/stores/authStore.js';
import { usePointActions } from '@/queries/points';
import { useDirectory } from '@/queries/users';
import { useCenters } from '@/queries/centers';
const { transferPoints } = usePointActions();
const { findCenter } = useCenters();
const modelValue = defineModel({ type: Boolean, required: true });

const emit = defineEmits(['transfer-success']);

const transferAmount = ref(0);
const transferRecipient = ref('');
const isLoading = ref(false);
const snackbarStore = useSnackbarStore();
const authStore = useAuthStore();

// Les destinataires : l'annuaire (tous pour l'administrateur principal, sinon mon centre), sans moi, relu à chaque ouverture
const { users, isLoading: isLoadingUsers, refresh: refreshUsers } = useDirectory();
const availableUsers = computed(() =>
  users.value.filter((user) => user._id !== authStore.userData.userId && user.isActive !== false),
);
watch(modelValue, async (isOpen) => {
  if (!isOpen) return;
  try {
    await refreshUsers(true);
  } catch {
    snackbarStore.showNotification('Erreur lors de la récupération des utilisateurs', 'onError', 'mdi-alert-circle');
  }
});

const validateTransferForm = () => {
  if (!transferAmount.value || transferAmount.value <= 0) {
    snackbarStore.showNotification('Le montant doit être supérieur à 0', 'onError', 'mdi-alert-circle');
    return false;
  }
  if (!transferRecipient.value) {
    snackbarStore.showNotification('Le destinataire est requis', 'onError', 'mdi-alert-circle');
    return false;
  }

  return true;
};

const confirmTransfer = async () => {
  if (!validateTransferForm()) return;

  try {
    isLoading.value = true;
    await transferPoints(transferRecipient.value, transferAmount.value);
    snackbarStore.showNotification('Transfert de points effectué', 'onPrimary', 'mdi-check');
    closeDialog();
    console.log('Success');
    emit('transfer-success');
  } catch (error) {
    console.log('error', error);
    snackbarStore.showNotification(error.message, 'onError', 'mdi-alert-circle');
  } finally {
    isLoading.value = false;
  }
};

const closeDialog = () => {
  modelValue.value = false;
  transferAmount.value = 0;
  transferRecipient.value = '';
};

const getCenterName = (centerId) => findCenter(centerId)?.name;

const getUserSubtitle = (user) => {
  if (user && authStore.userData.isAdmin) {
    return getCenterName(user.centerId);
  }
  return ' ';
};

const getUserFullName = (user) => {
  if (!user) return '';
  return `${user.name} ${user.lastName}`;
};
</script>

<style scoped>
:deep(.v-number-input .v-field__field input) {
  font-size: 50px;
  font-weight: 600;
}

/* :deep(.v-number-input.secondary .v-field__field input) {
  color: rgb(var(--v-theme-secondary)) !important;
  font-size: 1rem;
  font-weight: 600;
}

:deep(.v-btn--icon) {
  color: rgb(var(--v-theme-primary)) !important;
  background-color: rgb(var(--v-theme-surfaceContainer)) !important;


} */
</style>
