<template>
  <base-dialog v-model="modelValue" :title="props.title" max-width="400" :z-index="2600" :icon="props.icon">
    <!-- Le texte, ou un contenu mis en forme à sa place (une liste, par exemple) -->
    <slot>{{ props.text }}</slot>

    <template #actions>
      <v-btn color="primary" variant="text" flat class="custom-btn" @click="handleCancel">
        {{ props.cancelText }}
      </v-btn>
      <slot name="actions">
        <v-spacer />
        <v-btn :color="props.confirmColor" slim :disabled="props.isConfirmDisabled" @click="handleConfirm">
          {{ props.confirmText }}
        </v-btn>
      </slot>
    </template>
  </base-dialog>
</template>

<script setup>
const modelValue = defineModel({ type: Boolean, default: false });

const props = defineProps({
  title: {
    type: String,
    required: true,
  },
  text: {
    type: String,
    required: true,
  },
  icon: {
    type: String,
    default: '',
  },
  confirmText: {
    type: String,
    default: 'Confirmer',
  },
  cancelText: {
    type: String,
    default: 'Annuler',
  },
  isConfirmDisabled: {
    type: Boolean,
    default: false,
  },
  iconColor: {
    type: String,
    default: 'primary',
  },
  confirmColor: {
    type: String,
    default: 'primary',
  },
});

const emit = defineEmits(['confirm', 'cancel']);

const handleConfirm = () => {
  emit('confirm');
  modelValue.value = false;
};

const handleCancel = () => {
  emit('cancel');
  modelValue.value = false;
};
</script>

<style scoped>
.custom-btn {
  border: 1px solid rgba(185, 185, 185, 0.3) !important;
}

:deep(.base-dialog__card--centered .base-dialog__header) {
  justify-content: flex-start;
  text-align: start;
}
</style>
