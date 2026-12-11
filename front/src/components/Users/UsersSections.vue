<template>
  <div>
    <!-- Membres, candidatures et mutations reliés en un seul groupe (les deux dernières : administrateurs) -->
    <v-container v-if="isAdmin" class="pb-0">
      <div class="d-flex justify-center mt-4">
        <v-btn-toggle
          :model-value="section"
          mandatory
          connected
          variant="flat"
          color="primary"
          :size="smAndDown ? 'small' : 'default'"
          aria-label="Utilisateurs"
          @update:model-value="goTo"
        >
          <!-- Sur mobile, l'icône seule : le nom et le nombre en attente passent dans le libellé du bouton -->
          <v-btn
            v-for="item in sections"
            :key="item.value"
            :value="item.value"
            :prepend-icon="smAndDown ? undefined : item.icon"
            :aria-label="smAndDown ? iconLabel(item) : undefined"
          >
            <v-badge v-if="smAndDown" :model-value="item.badge > 0" color="error" :content="item.badge">
              <v-icon :icon="item.icon" />
            </v-badge>
            <template v-else>
              {{ item.title }}
              <v-badge
                v-if="item.badge > 0"
                color="error"
                :content="item.badge"
                inline
                class="ml-2"
                :aria-label="`${item.badge} en attente`"
              />
            </template>
          </v-btn>
        </v-btn-toggle>
      </div>
    </v-container>

    <router-view />
  </div>
</template>

<script setup>
// Membres, candidatures et mutations reliés en un seul groupe, le contenu de la page est dessous (`<router-view />`). Les deux jeux de pages
// (`pages/(tabs)/center/users*` pour le centre, `pages/admin/users*` pour l'administration) l'utilisent avec leur adresse de base.
import { useDisplay } from 'vuetify';
import { useAuthStore } from '@/stores/authStore.js';
import { useDirectory } from '@/queries/users';
import { useTransferRequests } from '@/queries/centerTransfers';

defineOptions({
  name: 'UsersSections',
});

const props = defineProps({
  // Adresse des pages : `/center/users` ou `/admin/users`
  basePath: {
    type: String,
    required: true,
  },
});

const route = useRoute();
const router = useRouter();
const { smAndDown } = useDisplay();
const authStore = useAuthStore();
const { users } = useDirectory();
// Les demandes de mutation à accepter donnent leur pastille à l'onglet « Mutations »
const { pendingCount } = useTransferRequests();

const isAdmin = computed(() => authStore.userData.isAdmin);

const pendingUsersCount = computed(() => users.value.filter((user) => user.registrationStatus === 'pending').length);

const sections = computed(() => [
  { value: 'members', path: props.basePath, title: 'Utilisateurs', icon: 'mdi-account-group-outline' },
  {
    value: 'candidatures',
    path: `${props.basePath}/candidatures`,
    title: 'Candidatures',
    icon: 'mdi-account-clock-outline',
    badge: pendingUsersCount.value,
  },
  {
    value: 'mutations',
    path: `${props.basePath}/mutations`,
    title: 'Mutations',
    icon: 'mdi-swap-horizontal',
    badge: pendingCount.value,
  },
]);

const iconLabel = (item) => (item.badge > 0 ? `${item.title}, ${item.badge} en attente` : item.title);

const section = computed(() => sections.value.find((item) => item.path === route.path)?.value ?? 'members');

const goTo = (value) => {
  const target = sections.value.find((item) => item.value === value);
  if (target && value !== section.value) router.push({ path: target.path, query: route.query });
};
</script>
