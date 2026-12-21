<template>
  <v-menu :close-on-content-click="false" location="bottom end" offset="10">
    <template #activator="{ props }">
      <v-tooltip location="bottom" text="Profil">
        <template #activator="{ props: tooltipProps }">
          <v-btn icon color="primary" variant="text" class="mr-2" v-bind="{ ...props, ...tooltipProps }">
            <UserAvatar :size="32" />
          </v-btn>
        </template>
      </v-tooltip>
    </template>

    <!-- Identité, points et équipe -->
    <v-card min-width="300" color="surfaceContainer" elevation="4" class="user-menu-card pa-4 mb-1">
      <v-list>
        <v-list-item>
          <template #prepend>
            <UserAvatar :size="32" />
          </template>
          <v-list-item-title class="text-title-large">
            {{ username }}
          </v-list-item-title>
          <v-list-item-subtitle>{{ email }}</v-list-item-subtitle>
          <LevelTag v-if="progress && authStore.userData.centerId" :xp="progress.xp" class="mt-1" />
        </v-list-item>
      </v-list>

      <v-divider />

      <v-list>
        <v-list-item>
          <div class="d-flex justify-space-between align-center">
            <div class="d-flex align-center pa-2">
              <PointIcon :size="40" />
              <div class="d-flex justify-space-between flex-column align-center ml-3">
                <div v-if="points > 99999" class="text-center text-body-large">
                  <v-icon class="mb-1" size="x-large"> mdi-infinity </v-icon>
                </div>
                <v-list-item-title v-else class="text-headline-small font-weight-bold mb-0 pa-0">
                  {{ points }}
                </v-list-item-title>
                <v-list-item-subtitle class="text-body-small font-weight-bold mt-n2 pa-0">
                  Points
                </v-list-item-subtitle>
              </div>
            </div>
            <div class="d-flex align-center">
              <v-icon color="onPrimaryContainer" icon="mdi-crowd" />
              <v-list-item-title class="text-body-large font-weight-bold ml-2"> Équipe </v-list-item-title>
              <v-list-item-subtitle class="ml-2">
                {{ currentTeam?.name || 'Non assigné' }}
                {{ currentTeam?.type === 'Renfort' ? '(Renfort)' : '' }}
              </v-list-item-subtitle>
            </div>
          </div>
        </v-list-item>
      </v-list>
    </v-card>

    <!-- Actions -->
    <v-card color="surfaceContainer" elevation="5" class="user-menu-card">
      <!-- Trois liens reliés en un seul groupe -->
      <v-btn-group connected variant="flat" color="primaryContainer" size="small" class="w-100 pa-0">
        <v-btn class="flex-grow-1" prepend-icon="mdi-account-cog" @click="$emit('navigate-profile')"> Profil </v-btn>
        <v-btn
          class="flex-grow-1"
          prepend-icon="mdi-cog"
          @click="router.push(parametersPath(authStore.userData.userId))"
        >
          Paramètres
          <template v-if="!hasPhone" #append>
            <v-badge color="error" icon="mdi-exclamation-thick" inline />
          </template>
        </v-btn>
        <v-btn class="flex-grow-1" prepend-icon="mdi-logout" @click="$emit('logout')"> Se déconnecter </v-btn>
      </v-btn-group>

      <div class="d-flex justify-end">
        <v-btn
          prepend-icon="mdi-information-outline"
          variant="text"
          color="onPrimaryContainer"
          class="text-body-medium"
          @click="$emit('navigate-contact')"
        >
          Assistance
        </v-btn>
      </div>
    </v-card>
  </v-menu>
</template>

<script setup>
import LevelTag from '@/onboarding/LevelTag.vue';
import { useOnboarding } from '@/onboarding/queries';
import { useBalance } from '@/queries/points';
import { useAuthStore } from '@/stores/authStore.js';
import { parametersPath } from '@/utils/profilePaths.js';

const authStore = useAuthStore();
const router = useRouter();
const { points } = useBalance();
const { progress } = useOnboarding();

defineProps({
  username: {
    type: String,
    required: true,
  },
  email: {
    type: String,
    required: true,
  },
  avatar: {
    type: String,
    default: null,
  },
  currentTeam: {
    type: Object,
    default: null,
  },
});

defineEmits(['navigate-profile', 'navigate-parameter', 'logout', 'navigate-contact']);

const hasPhone = computed(() => authStore.userData.phone);
</script>

<style scoped>
/* Ombre plus claire que celle de Vuetify (0.3 et 0.15) */
.user-menu-card {
  --v-shadow-key-opacity: 0.15;
  --v-shadow-ambient-opacity: 0.08;
}

:deep(.v-list-item) .v-list-item__overlay {
  background-color: transparent !important;
}
</style>
