<template>
  <GenericDialog v-model="modelValue" title="Utilisateur" max-width="600" retain-focus>
    <template #content>
      <template v-if="user">
        <div class="d-flex align-center">
          <UserAvatar
            :size="60"
            :user="user"
            :letter-count="2"
            :ring="false"
            variant="flat"
            color="primary"
            class="mr-3"
          />
          <div class="min-width-0">
            <div class="text-headline-small">{{ user.name }} {{ user.lastName.toUpperCase() }}</div>
            <LevelTag :xp="user.onboarding?.xp" />
            <div class="text-body-large text-medium-emphasis">
              {{ user.email }}
            </div>
          </div>
        </div>

        <div class="mt-6 mb-2">
          <v-row>
            <v-col cols="12" md="6">
              <div class="text-body-large mb-2">Informations</div>
              <v-list>
                <v-list-item>
                  <template #prepend>
                    <v-icon>mdi-account-check-outline</v-icon>
                  </template>

                  <v-list-item-subtitle>
                    <v-chip
                      rounded="lg"
                      color="onBackground"
                      :color="user.registrationStatus === 'pending' ? 'warning' : 'success'"
                      size="small"
                    >
                      {{ user.registrationStatus === 'pending' ? 'Candidature en attente' : 'Candidature approuvée' }}
                    </v-chip>
                    <v-chip v-if="user.isActive === false" rounded="lg" color="error" size="small" class="ml-2">
                      Compte désactivé
                    </v-chip>
                  </v-list-item-subtitle>
                </v-list-item>
                <v-list-item>
                  <template #prepend>
                    <v-icon>mdi-airport</v-icon>
                  </template>

                  <v-list-item-subtitle>
                    <v-chip color="onBackground" rounded="lg" size="small" class="mr-2">
                      {{ getCenterName?.name || 'No center' }}
                    </v-chip>
                  </v-list-item-subtitle>
                </v-list-item>
                <v-list-item>
                  <template #prepend>
                    <v-icon>mdi-calendar</v-icon>
                  </template>
                  <v-list-item-title>Date d'inscription</v-list-item-title>
                  <v-list-item-subtitle>{{ new Date(user.createdAt).toLocaleDateString() }}</v-list-item-subtitle>
                </v-list-item>
              </v-list>
            </v-col>
          </v-row>
          <v-row>
            <v-col cols="12" md="6">
              <v-card
                v-if="!user.isAdmin && isMasterAdmin"
                flat
                class="pa-4"
                color="surfaceContainerHighest"
                @click="$emit('makeAdmin', user)"
              >
                <div class="d-flex align-center ga-3">
                  <v-icon>mdi-shield-account</v-icon>
                  <v-list-item-title>Octroyer statut admin</v-list-item-title>
                </div>
              </v-card>
              <v-card
                v-if="user.isAdmin && isMasterAdmin"
                flat
                class="pa-4"
                color="surfaceContainerHighest"
                @click="$emit('removeAdmin', user)"
              >
                <div class="d-flex align-center ga-3">
                  <v-icon>mdi-shield-crown-outline</v-icon>
                  <v-list-item-title>Enlever statut admin</v-list-item-title>
                </div>
              </v-card>
            </v-col>
            <v-col cols="12" md="6">
              <v-card
                v-if="isMasterAdmin"
                flat
                class="pa-4"
                color="surfaceContainerHighest"
                @click="$emit('assignCenter', userId)"
              >
                <div class="d-flex align-center ga-3">
                  <v-icon>mdi-airport</v-icon>
                  <v-list-item-title>Modifier le centre</v-list-item-title>
                </div>
              </v-card>
            </v-col>
            <v-col v-if="canManageAccount" cols="12" md="12">
              <v-card
                v-if="user.isActive !== false"
                flat
                class="pa-4"
                color="surfaceContainerHighest"
                role="button"
                @click="$emit('deactivate', user)"
              >
                <div class="d-flex align-center ga-3">
                  <v-icon color="error">mdi-account-off-outline</v-icon>
                  <v-list-item-title>Désactiver le compte</v-list-item-title>
                </div>
              </v-card>
              <v-card
                v-else
                flat
                class="pa-4"
                color="surfaceContainerHighest"
                role="button"
                @click="$emit('reactivate', user)"
              >
                <div class="d-flex align-center ga-3">
                  <v-icon color="primary">mdi-account-reactivate-outline</v-icon>
                  <v-list-item-title>Réactiver le compte</v-list-item-title>
                </div>
              </v-card>
            </v-col>
            <v-col cols="12" md="12">
              <v-card
                v-if="isMasterAdmin && user && user._id !== authStore.userData.userId"
                flat
                class="pa-4"
                color="error"
                @click="$emit('delete', user)"
              >
                <div class="d-flex align-center ga-3">
                  <v-icon>mdi-delete</v-icon>
                  <v-list-item-title>Supprimer l'utilisateur</v-list-item-title>
                </div>
              </v-card>
            </v-col>
          </v-row>
        </div>
      </template>
    </template>
  </GenericDialog>
</template>

<script setup>
import { useAuthStore } from '@/stores/authStore';
import LevelTag from '@/onboarding/LevelTag.vue';
import { useCenters } from '@/queries/centers';
import { useDirectory } from '@/queries/users';

const authStore = useAuthStore();
const { findCenter } = useCenters();
const { getUser } = useDirectory();
const props = defineProps({
  userId: {
    type: String,
    required: true,
  },
});

const modelValue = defineModel({ type: Boolean, required: true });

defineEmits(['makeAdmin', 'removeAdmin', 'assignCenter', 'delete', 'deactivate', 'reactivate']);

const isMasterAdmin = computed(() => authStore.userData.isAdmin && authStore.userData.adminType === 'master');

const user = computed(() => {
  return getUser(props.userId) ?? null;
});

// Désactiver / réactiver (le serveur applique la même règle) : jamais soi-même ; le master pour tout compte, un administrateur
// local pour les membres non administrateurs de son centre
const canManageAccount = computed(() => {
  const me = authStore.userData;
  if (!me.isAdmin || !user.value || user.value._id === me.userId) return false;
  return isMasterAdmin.value || (!user.value.isAdmin && user.value.centerId === me.centerId);
});

const getCenterName = computed(() => {
  return findCenter(user.value?.centerId);
});
</script>
