<template>
  <ImpactDialog
    v-model="modelValue"
    title="Supprimer l'équipe"
    confirm-label="Supprimer l'équipe"
    alert-type="error"
    alert-icon="mdi-delete-outline"
    :loading="loading"
    @confirm="emit('confirm')"
  >
    <template #alert>
      <template v-if="impact">
        <p class="text-body-large font-weight-medium">Équipe {{ impact.team.name }}</p>
        <p class="text-body-medium">
          À partir du {{ formatDay(impact.from) }}, plus personne n'en fera partie. Les plannings passés ne changent pas.
        </p>
      </template>
    </template>

    <template v-if="impact">
      <p v-if="!impact.members.length" class="text-body-medium text-medium-emphasis">
        Personne n'est dans cette équipe à partir d'aujourd'hui : rien ne sera annulé.
      </p>
      <section v-else class="d-flex flex-column ga-2" aria-label="Membres concernés">
        <p class="text-body-small text-medium-emphasis">
          {{ impact.members.length }} membre(s) concerné(s). Ce qui est listé pour chacun sera annulé et les personnes
          concernées par les demandes seront prévenues par e-mail. Les congés et autres entrées sans vacation sont conservés.
        </p>
        <MemberImpactList :members="impact.members" />
      </section>
    </template>
  </ImpactDialog>
</template>

<script setup>
import ImpactDialog from '@/components/Impact/ImpactDialog.vue';
import MemberImpactList from '@/components/Impact/MemberImpactList.vue';
import { formatDay } from '@/utils/dayFields.js';

defineProps({
  /** Réponse 409 de DELETE /team/:id : { team: { _id, name }, from, members: [{ userId, name, demands, entries }] } */
  impact: { type: Object, default: null },
  loading: { type: Boolean, default: false },
});

const modelValue = defineModel({ type: Boolean, required: true });
const emit = defineEmits(['confirm']);
</script>
