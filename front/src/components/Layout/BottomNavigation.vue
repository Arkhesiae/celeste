<template>
  <v-bottom-navigation
    v-if="smAndDown && isLoggedIn"
    elevation="0"
    flat
    class="bottom-nav"
    bg-color="background"
    grow
    height="64"
    style="z-index: 2000 !important"
  >
    <!-- Les boutons du rail du bureau (VNavigationBtn), mêmes entrées (useNavigationItems), avec l'accueil en premier -->
    <VNavigationBtn
      v-for="navItem in items"
      :key="navItem.path"
      :to="navItem.to"
      :active="navItem.isActive"
      stacked
      :icon="navItem.iconInactive"
      :active-icon="navItem.iconActive"
      :badge="navItem.badgeCount > 0 ? navItem.badgeCount : false"
      color="primary"
      base-color="onBackground"
      @click="hapticsImpact"
    >
      <span class="bottom-nav__text">{{ navItem.title }}</span>
    </VNavigationBtn>
  </v-bottom-navigation>
</template>

<script setup>
import { storeToRefs } from 'pinia';
import { VNavigationBtn } from 'vuetify/labs/VNavigationBtn';
import { useDisplay } from 'vuetify';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { useAuthStore } from '@/stores/authStore.js';
import { useNavigationItems } from '@/composables/useNavigationItems.js';

const hapticsImpact = async () => {
  await Haptics.impact({ style: ImpactStyle.Light });
};

const { smAndDown } = useDisplay();
const { isLoggedIn } = storeToRefs(useAuthStore());
const { homeItem, mainItems } = useNavigationItems();

const items = computed(() => [homeItem.value, ...mainItems.value]);
</script>

<style scoped>
/* La barre garde 64 px de boutons (sa prop `height`, la taille que connaît la mise en page de Vuetify) et se prolonge sous l'indicateur
   d'accueil par la zone de sécurité, comme le veut Material 3. Le reste de la page s'en écarte d'autant : styles/safe-area.css */
.bottom-nav {
  position: fixed;
  height: calc(64px + env(safe-area-inset-bottom, 0px)) !important;
  padding-bottom: env(safe-area-inset-bottom, 0px) !important;
}

/* Libellé sous l'icône : comme sur le rail du bureau */
.bottom-nav__text {
  font-size: 0.6875rem;
  line-height: 1.2;
}
</style>
