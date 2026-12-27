<template>
  <GenericDialog v-model="modelValue" title="Modifier la date de naissance">
    <template #content>
      <div class="d-flex align-center justify-space-between mb-4">
        <div>
          <span>Date de naissance actuelle</span>
          <v-list-item-subtitle>
            {{ formatDayLong(authStore.userData.birthDay) || 'Non renseignée' }}
          </v-list-item-subtitle>
        </div>
      </div>

      <v-form ref="birthDateForm" v-model="birthDateValid" @submit.prevent="handleSubmit">
        <v-text-field
          v-model="birthDate"
          flat
          :rules="birthDateRules"
          label="Date de naissance"
          required
          type="date"
          prepend-inner-icon="mdi-calendar"
          variant="solo-filled"
          color="primary"
          rounded="xl"
          bg-color="surface"
          hide-details="auto"
          :max="todayInCenter()"
        />
      </v-form>
    </template>

    <template #footer>
      <v-btn color="primary" variant="text" :disabled="loading" @click="close"> Annuler </v-btn>
      <v-btn color="primary" variant="tonal" :loading="loading" :disabled="!birthDateValid" @click="handleSubmit">
        Enregistrer
      </v-btn>
    </template>
  </GenericDialog>
</template>

<script setup>
import { formatDayLong } from '@/utils/formatDay';
import { todayInCenter } from '@/queries/centers';
import { useAuthStore } from '@/stores/authStore';
import { profileService } from '@/services/profileService';

const authStore = useAuthStore();

const modelValue = defineModel({ type: Boolean, default: false });
defineEmits(['success', 'error']);

const birthDateForm = ref(null);
const birthDateValid = ref(false);
const loading = ref(false);
const birthDate = ref('');

const birthDateRules = [
  (v) => !!v || 'La date de naissance est requise',
  (v) => v <= todayInCenter() || 'La date de naissance ne peut pas être dans le futur',
];

watch(modelValue, (value) => {
  if (!value) resetForm();
});

const resetForm = () => {
  birthDate.value = '';
  birthDateForm.value?.reset();
};

const close = () => {
  modelValue.value = false;
};

const handleSubmit = async () => {
  const { valid } = await birthDateForm.value.validate();
  if (!valid) return;

  loading.value = true;
  try {
    await profileService.updateBirthDate(birthDate.value);
    authStore.userData.birthDay = birthDate.value;
    close();
  } catch {
    // TODO: handle error
  } finally {
    loading.value = false;
  }
};
</script>

<style scoped>
.v-btn {
  text-transform: none;
  letter-spacing: 0;
}
</style>
