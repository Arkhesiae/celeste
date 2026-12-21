<template>
  <div>
    <!-- Calendrier et grille de l'équipe, reliés en un seul groupe : l'un ou l'autre est affiché en dessous -->
    <v-container v-if="centerId" class="pb-0">
      <div class="d-flex justify-center mt-4">
        <v-btn-toggle
          :model-value="section"
          mandatory
          connected
          variant="flat"
          color="primary"
          :size="smAndDown ? 'small' : 'default'"
          aria-label="Planning"
          @update:model-value="goTo"
        >
          <!-- Sur mobile, des icônes seules (le nom reste en aria-label et en infobulle), comme les autres onglets -->
          <v-btn
            v-for="item in SECTIONS"
            :key="item.value"
            :value="item.value"
            :prepend-icon="smAndDown ? undefined : item.icon"
            :aria-label="item.label"
            :title="item.label"
          >
            <v-icon v-if="smAndDown" :icon="item.icon" />
            <template v-else>{{ item.label }}</template>
          </v-btn>
        </v-btn-toggle>
      </div>
    </v-container>

    <router-view />
  </div>
</template>

<script setup>
// Onglet du bas : racine de ses pages, il retrouve son défilement (router/scrollRestoration.js)
definePage({ meta: { tab: 'planning' } });

import { useDisplay } from 'vuetify';
import { useAuthStore } from '@/stores/authStore.js';

const SECTIONS = [
  { value: 'calendar', label: 'Calendrier', icon: 'mdi-calendar-outline' },
  { value: 'grid', label: 'Grille', icon: 'mdi-view-week-outline' },
  { value: 'board', label: 'Tableau de service', icon: 'mdi-clipboard-list-outline' },
];

const route = useRoute();
const router = useRouter();
const { smAndDown } = useDisplay();
const authStore = useAuthStore();

// Un administrateur principal sans centre n'a pas de grille : il n'y a alors rien à alterner
const centerId = computed(() => authStore.userData.centerId);

// La section affichée est la fin de l'adresse : /planning/calendar, /planning/grid ou /planning/board
const section = computed(() => {
  if (route.path.endsWith('/grid')) return 'grid';
  return route.path.endsWith('/board') ? 'board' : 'calendar';
});

// La grille s'ouvre sur l'équipe de l'utilisateur (voir pages/planning/grid.vue)
const goTo = (value) => {
  if (value && value !== section.value) {
    router.push({ path: `/planning/${value}` });
  }
};
</script>
