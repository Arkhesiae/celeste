<script setup lang="ts">
import { useAssistanceStore } from '@/stores/assistanceStore';

interface Props {
  errorMessage?: string;
  errorIcon?: string;
  errorTitle?: string;
  errorDescription?: string;
  // Ajoute le bouton « Contacter un administrateur », quand lui seul peut régler le problème
  contactAdmin?: boolean;
}

const modelValue = defineModel<boolean>({ required: true });
defineProps<Props>();

const closeDialog = () => {
  modelValue.value = false;
};

const assistanceStore = useAssistanceStore();

const openAssistance = () => {
  closeDialog();
  assistanceStore.open();
};
</script>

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

<style scoped></style>
