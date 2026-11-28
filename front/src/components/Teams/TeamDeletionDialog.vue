<template>
  <ImpactDialog
    v-model="modelValue"
    title="Supprimer l'équipe"
    confirm-label="Supprimer l'équipe"
    alert-type="error"
    alert-icon="mdi-delete-outline"
    :confirm-disabled="Boolean(impact?.shortage) && !understood"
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
      <v-alert v-if="impact.shortage" type="warning" icon="mdi-calendar-alert-outline" rounded="xl">
        Le tour de service a {{ impact.shortage.requiredTeams }} jours et il ne resterait que
        {{ impact.shortage.teamsAfter }} équipe(s) : des vacations du cycle ne seront tenues par aucune équipe.
      </v-alert>
      <v-checkbox
        v-if="impact.shortage"
        v-model="understood"
        color="error"
        hide-details
        label="Je comprends que des vacations du tour de service ne seront tenues par aucune équipe"
      />

      <p v-if="!impact.members.length" class="text-body-medium text-medium-emphasis">
        Personne n'est dans cette équipe à partir d'aujourd'hui : rien ne sera annulé.
      </p>
      <section v-else class="d-flex flex-column ga-2" aria-label="Membres concernés">
        <p class="text-body-small text-medium-emphasis">
          {{ impact.members.length }} membre(s) concerné(s), dont {{ withoutTeam }} sans équipe ensuite : ils devront en choisir
          une. Ce qui est listé pour chacun sera annulé et les personnes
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

const props = defineProps({
  /** Réponse 409 de DELETE /team/:id : { team: { _id, name }, from, shortage, members: [{ userId, name, leftWithoutTeam, demands, entries }] } */
  impact: { type: Object, default: null },
  loading: { type: Boolean, default: false },
});

const modelValue = defineModel({ type: Boolean, required: true });
const emit = defineEmits(['confirm']);

const withoutTeam = computed(() => props.impact?.members.filter((member) => member.leftWithoutTeam).length ?? 0);

// La case est à recocher à chaque ouverture
const understood = ref(false);
watch(
  () => [modelValue.value, props.impact],
  () => {
    understood.value = false;
  },
);
</script>
