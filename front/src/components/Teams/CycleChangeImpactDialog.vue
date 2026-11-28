<template>
  <ImpactDialog
    v-model="modelValue"
    title="Confirmer le changement de position"
    confirm-label="Forcer le changement"
    :loading="loading"
    @confirm="emit('confirm')"
  >
    <template #alert>
      <p>{{ impact?.message }}</p>
      <p class="text-body-small mt-1">
        Les personnes concernées sont prévenues par e-mail. Les congés et autres entrées sans vacation sont conservés.
      </p>
    </template>

    <MemberImpactList :members="impact?.members ?? []" />
  </ImpactDialog>
</template>

<script setup>
import ImpactDialog from '@/components/Impact/ImpactDialog.vue';
import MemberImpactList from '@/components/Impact/MemberImpactList.vue';

defineProps({
  /** Réponse 409 de PUT /team/:id/cycle-position : { message, teams, members: [{ userId, name, demands, entries }] } */
  impact: { type: Object, default: null },
  loading: { type: Boolean, default: false },
});

const modelValue = defineModel({ type: Boolean, default: false });
const emit = defineEmits(['confirm']);
</script>
