<template>
  <div>
    <v-alert
      v-if="!authStore.userData.centerId"
      color="error"
      rounded="xl"
      class="mb-4 pa-4 cursor-pointer"
      icon="mdi-alert-outline"
      @click="router.push('/profile/' + authStore.userData.userId)"
    >
      <AlertContent title="Aucun centre assigné" chevron>
        <template #default>
          <div class="text-medium-emphasis">Vous n'avez pas de centre assigné.</div>
          <div>Vous n'appartenez à aucun centre. Le site ne sera pas fonctionnel.</div>
        </template>
      </AlertContent>
    </v-alert>

    <v-alert
      v-if="!teamUnknown && !currentTeam"
      color="error"
      rounded="xl"
      class="mb-4 pa-4 cursor-pointer"
      icon="mdi-alert-circle-outline"
      @click="router.push('/profile/' + authStore.userData.userId)"
    >
      <AlertContent title="Aucune équipe assignée" chevron>
        <template #default>
          <div class="text-medium-emphasis">
            Vous n'avez pas d'équipe assignée. Vous ne pourrez pas effectuer de remplacements ou de permutations.
          </div>
          <div>Pour assigner une équipe, veuillez vous rendre sur la page profil.</div>
        </template>
      </AlertContent>
    </v-alert>

    <v-alert
      v-if="currentTeam && !currentTeam.cycleStartDate"
      color="error"
      rounded="xl"
      class="mb-4 pa-4 cursor-pointer"
      icon="mdi-alert-outline"
      @click="assistance.open()"
    >
      <AlertContent title="Equipe inactive" chevron>
        <template #default>
          <div class="text-medium-emphasis">Votre équipe est inactive.</div>
          <div>
            Vous ne pouvez pas poster de demandes de remplacements ou de permutations mais vous pourrez toujours en
            recevoir car votre équipe n'a pas encore de début de cycle défini.
          </div>
        </template>
      </AlertContent>
    </v-alert>

    <v-alert
      v-if="!rotationUnknown && !activeRotation"
      color="error"
      rounded="xl"
      class="mb-4 pa-4 cursor-pointer"
      icon="mdi-alert-outline"
      @click="router.push('/profile/' + authStore.userData.userId)"
    >
      <AlertContent title="Aucun tour de service actif">
        <template #default>
          <div class="text-medium-emphasis">Aucun tour de service n'est actuellement actif.</div>
          <div>
            Sans tour de service actif, vous ne pourrez pas effectuer de remplacements ou de permutations. Veuillez
            contacter un administrateur.
          </div>
        </template>
      </AlertContent>
    </v-alert>
  </div>
</template>

<script setup>
import { useAuthStore } from '@/stores/authStore';
import { useAssistanceStore } from '@/stores/assistanceStore.js';
import { useMyTeam } from '@/queries/teams';
import { useRotations } from '@/queries/rotations';
import { useRouter } from 'vue-router';

const authStore = useAuthStore();
const { currentTeam, isPending: teamUnknown } = useMyTeam();
const { activeRotation, isPending: rotationUnknown } = useRotations(() => authStore.userData.centerId);
const router = useRouter();
const assistance = useAssistanceStore();

</script>
