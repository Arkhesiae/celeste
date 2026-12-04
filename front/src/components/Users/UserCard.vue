<template>
  <v-card
    class="px-2 ma-0"
    :rounded="smAndDown ? 'lg' : 'xl'"
    variant="flat"
    :color="smAndDown ? 'transparent ' : 'surface'"
    @click="$emit('click', user)"
  >
    <v-card-item class="pa-0 pt-2">
      <v-card-title class="d-flex justify-space-between align-start ga-2">
        <div class="d-flex align-center min-width-0">
          <v-avatar color="primary" variant="tonal" size="40" class="mr-2">
            {{ user.name.charAt(0) }}{{ user.lastName.charAt(0) }}
          </v-avatar>
          <div class="min-width-0">
            <div class="d-flex align-center ga-2 text-body-large">
              {{ user.name }} {{ user.lastName.toUpperCase() }}
            </div>
            <div class="text-body-small text-medium-emphasis">
              {{ user.email }}
            </div>
            <LevelTag :xp="user.onboarding?.xp" still class="mt-1" />
          </div>
        </div>
        <!-- Le solde, en haut à droite : « nombre + icône » ; flouté quand la transparence du centre ne le montre pas -->
        <div class="d-flex align-center flex-shrink-0 ga-1 mr-2">
          <v-icon v-if="user.points > 99999" icon="mdi-infinity" aria-label="Points illimités" />
          <span v-else-if="user.points || user.points === 0" class="text-title-large font-weight-bold">{{ user.points }}</span>
          <span v-else class="text-title-large font-weight-bold blurred" aria-label="Points masqués">XX</span>
          <PointIcon :size="22" />
          <span class="d-sr-only">points</span>
        </div>
      </v-card-title>
    </v-card-item>
    <v-card-text class="pa-0 my-2 d-flex justify-start">
      <div v-if="user.isAdmin" class="d-flex mr-2" :class="user.adminType === 'master' ? 'block' : ''">
        <v-chip rounded="lg" variant="flat" color="surface" size="small">
          <v-icon v-if="user.isAdmin && user.adminType === 'master'" class="mr-2" color="primary">
            mdi-star-four-points
          </v-icon>
          <v-icon v-else class="mr-2" color="onBackground"> mdi-shield-crown-outline </v-icon>
          Admin
        </v-chip>
      </div>

      <v-chip color="primary" rounded="xl" variant="flat" size="small" class="mr-2">
        {{ getCenterById(user.centerId)?.name || 'No center' }}
      </v-chip>
      <v-chip color="primary" rounded="lg" size="small" class="mr-2">
        {{ getTeamName(user.currentTeam?.teamId) }}
      </v-chip>

      <v-chip v-if="user.isActive === false" color="error" rounded="lg" size="small" class="mr-2">Désactivé</v-chip>

      <v-chip v-if="user.status === 'pending'" :color="user.status === 'pending' ? 'warning' : 'success'" size="small">
        {{ user.status === 'pending' ? 'En attente' : 'Approuvé' }}
      </v-chip>
    </v-card-text>
  </v-card>
  <v-divider v-if="smAndDown" opacity="0.05" class="ma-0 pa-0" />
</template>

<script setup>
import { useDisplay } from 'vuetify';
import { useAuthStore } from '@/stores/authStore';
import LevelTag from '@/onboarding/LevelTag.vue';
import { useCenters } from '@/queries/centers';
import { useAllTeams, useMyCenterTeams } from '@/queries/teams';

const { smAndDown } = useDisplay();
const authStore = useAuthStore();
const { findCenter: getCenterById } = useCenters();
const { teams: allTeams } = useAllTeams();
const { teams: myTeams } = useMyCenterTeams();

defineProps({
  user: {
    type: Object,
    required: true,
  },
});

defineEmits(['click', 'approve', 'makeAdmin', 'removeAdmin', 'assignCenter', 'delete']);

const isMasterAdmin = computed(() => authStore.userData.isAdmin && authStore.userData.adminType === 'master');
// const isLocalAdmin = computed(() => authStore.userData.isAdmin && authStore.userData.adminType === 'local');

const getTeamName = (team) => {
  if (!team) return 'Aucune équipe';
  const known = isMasterAdmin.value ? allTeams.value : myTeams.value;
  return 'Equipe ' + (known.find((t) => t._id === team)?.name ?? team);
};
</script>

<style scoped>
.block {
  position: relative;
  z-index: 0;
  overflow: visible !important;
  opacity: 1 !important;
}

.block:after,
.block:before {
  content: '';
  position: absolute;
  left: -1.5px;
  top: -1.5px;
  border-radius: 10px;
  background: linear-gradient(
    45deg,
    #ffc0d4,
    rgba(237, 202, 255, 0.94),
    rgba(250, 152, 248, 0.05),
    rgba(159, 159, 248, 0.22),
    #ffccdd
  );
  background-size: 400%;
  width: calc(100% + 3px);
  height: calc(100% + 3px);
  z-index: -1;
  animation: steam 7s linear infinite;
}

.block:after {
  filter: blur(5px);
}

.v-card {
  cursor: pointer;
  transition: transform 0.2s;
}

.blurred {
  filter: blur(8px);
}
</style>
