<template>
  <BaseDialog v-model="modelValue" title="Changement de centre" :max-width="500">
    <v-select
      v-model="selectedCenter"
      rounded="lg"
      :items="centers"
      item-title="name"
      item-value="_id"
      variant="outlined"
      label="Sélectionner un centre"
      hide-details
    />

    <template #actions>
      <v-spacer />
      <v-btn variant="text" @click="modelValue = false">Annuler</v-btn>
      <v-btn @click="handleAssignCenter">Assigner</v-btn>
    </template>
  </BaseDialog>
</template>

<script setup>
import { useCenters } from '@/queries/centers';
import { useDirectory } from '@/queries/users';
const { centers } = useCenters();
const { getUser } = useDirectory();

const props = defineProps({
  userId: {
    type: String,
    default: null,
  },
});

const modelValue = defineModel({ type: Boolean, required: true });

const emit = defineEmits(['center-assigned']);

const selectedCenter = ref(null);

const user = computed(() => getUser(props.userId) ?? null);

// Réinitialiser la sélection quand l'utilisateur change
watch(
  () => props.userId,
  (newUserId) => {
    if (newUserId) {
      selectedCenter.value = user.value?.centerId;
    }
  },
  { immediate: true },
);

// Le parent envoie la demande : le serveur peut exiger une confirmation, c'est lui qui annonce le résultat
const handleAssignCenter = () => {
  if (!selectedCenter.value || !user.value) return;
  emit('center-assigned', { userId: user.value._id, centerId: selectedCenter.value });
  modelValue.value = false;
};
</script>
