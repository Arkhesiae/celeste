<template>
  <BaseDialog v-model="modelValue" persistent :icon="errorIcon" :title="errorTitle" :max-width="500">
    <p class="text-title-small text-medium-emphasis">{{ errorMessage }}</p>

    <template #actions>
      <v-btn v-if="contactAdmin" variant="text" @click="openAssistance">Contacter un administrateur</v-btn>
      <v-spacer />
      <v-btn color="primary" @click="closeDialog">Fermer</v-btn>
    </template>
  </BaseDialog>
</template>

<script setup>
import { useAssistanceStore } from '@/stores/assistanceStore';

const modelValue = defineModel({ type: Boolean, required: true });
defineProps({
  errorMessage: {
    type: String,
    default: undefined,
  },
  errorIcon: {
    type: String,
    default: undefined,
  },
  errorTitle: {
    type: String,
    default: undefined,
  },
  errorDescription: {
    type: String,
    default: undefined,
  },
  // Ajoute le bouton « Contacter un administrateur », quand lui seul peut régler le problème
  contactAdmin: {
    type: Boolean,
    default: false,
  },
});

const closeDialog = () => {
  modelValue.value = false;
};

const assistanceStore = useAssistanceStore();

const openAssistance = () => {
  closeDialog();
  assistanceStore.open();
};
</script>

<style scoped></style>
