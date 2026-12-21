<template>
  <v-navigation-drawer v-if="!smAndDown && isLoggedIn" rail order="-1" border="none" rail-width="96px">
    <!-- Trois rangées : le logo, les entrées principales, les aides. La dernière prend un peu plus de la place restante que la première :
         les entrées principales sont donc un peu au-dessus du milieu de l'écran (elles remontent encore si la fenêtre est trop basse) -->
    <div class="desktop-nav">
      <div class="py-6 d-flex align-start justify-center">
        <v-btn
          icon
          class="desktop-nav__home"
          elevation="0"
          color="primary"
          :to="tabTarget('dashboard', '/dashboard')"
          :ripple="false"
          aria-label="Tableau de bord"
        >
          <!-- Le logo sur l'accueil, l'icône d'accueil ailleurs -->
          <v-scale-transition mode="out-in">
            <Logo v-if="isHome" key="logo" class="desktop-nav__logo" width="30" height="30" />
            <v-icon v-else key="home" icon="mdi-home" color="background" />
          </v-scale-transition>
        </v-btn>
      </div>

      <nav class="d-flex flex-column ga-4" aria-label="Navigation principale">
        <VNavigationBtn
          v-for="navItem in visibleItems"
          :key="navItem.path"
          :to="navItem.to"
          :active="navItem.isActive"
          stacked
          :icon="navItem.iconInactive"
          :active-icon="navItem.iconActive"
          :badge="navItem.badgeCount > 0 ? navItem.badgeCount : false"
          color="primary"
          base-color="onBackground"
        >
          <span class="desktop-nav__text">{{ navItem.title }}</span>
        </VNavigationBtn>
      </nav>

      <nav class="py-4 align-self-end" aria-label="Aide et réglages">
        <VNavigationBtn
          v-for="navItem in footerItems"
          :key="navItem.title"
          :to="navItem.path"
          :active="navItem.isActive"
          stacked
          :icon="navItem.iconInactive"
          :active-icon="navItem.iconActive"
          :text="navItem.title"
          :aria-label="navItem.title"
          labels="none"
          class="desktop-nav__outlined"
          color="primary"
          base-color="onBackground"
          @click="navItem.action?.()"
        />
      </nav>
    </div>
  </v-navigation-drawer>
</template>

<script setup>
import { storeToRefs } from 'pinia';
import { useDisplay } from 'vuetify';
import { useAuthStore } from '@/stores/authStore.js';
import { tabTarget } from '@/router/tabMemory.js';
import { useNavigationItems } from '@/composables/useNavigationItems.js';

const authStore = useAuthStore();
const { smAndDown } = useDisplay();
const route = useRoute();
const isHome = computed(() => route.name === '/(tabs)/dashboard');

const { isLoggedIn } = storeToRefs(authStore);

// Les entrées, partagées avec la barre du bas et le tiroir mobile ; en bas du rail, Infos, Assistance et Paramètres en icônes seules
const { mainItems: visibleItems, secondaryItems: footerItems } = useNavigationItems();
</script>

<style scoped>
.desktop-nav {
  display: grid;
  grid-template-rows: 3fr auto 4fr;
  min-height: 100%;
}

/* Libellé sous l'icône : un cran sous les 12 px du composant (le contenu du slot s'affiche dans le libellé) */
.desktop-nav__text {
  font-size: 0.6875rem;
  line-height: 1.2;
}

/* Variante contournée et plus petite : une pastille ronde de 40 px (56 px dans le composant) au centre des 96 px du rail, bordée de
   primaire à 20 %. Le composant n'a pas de prop variant ni de taille ; tout y part du bord gauche, donc on déplace la pastille (28 px =
   (96 - 40) / 2) et l'icône (8 px = (40 - 24) / 2). La bordure est portée par la couche de survol, toujours visible, et non par
   l'indicateur, qui n'apparaît que sur la page active. */
.desktop-nav__outlined {
  padding-block: 40px 0;
  margin-block: 12px;
}

.desktop-nav__outlined :deep(.v-navigation-btn__pill) {
  inset-inline-start: 28px;
}

.desktop-nav__outlined :deep(.v-navigation-btn__indicator),
.desktop-nav__outlined :deep(.v-navigation-btn__overlay) {
  width: 40px;
  height: 40px;
  transition:
    border-radius 0.2s cubic-bezier(0.2, 0, 0, 1),
    box-shadow 0.2s cubic-bezier(0.2, 0, 0, 1),
    background-color 0.2s cubic-bezier(0.2, 0, 0, 1);
}

/* La pastille ronde devient un carré arrondi sur la page active et pendant l'appui (indicateur, couche de survol et bordure ensemble) */
.desktop-nav__outlined.v-navigation-btn--active :deep(.v-navigation-btn__indicator),
.desktop-nav__outlined.v-navigation-btn--active :deep(.v-navigation-btn__overlay),
.desktop-nav__outlined:active :deep(.v-navigation-btn__indicator),
.desktop-nav__outlined:active :deep(.v-navigation-btn__overlay) {
  border-radius: 12px;
}

.desktop-nav__outlined :deep(.v-navigation-btn__icon) {
  top: 8px;
  inset-inline-start: 8px;
}

.desktop-nav__outlined :deep(.v-navigation-btn__overlay) {
  box-shadow: inset 0 0 0 1px color-mix(in srgb, rgb(var(--v-theme-primary)) 20%, transparent);
}

/* Le logo prend la couleur du fond (le bouton est primaire) ; Logo.vue le peint aux couleurs du thème par défaut */
.desktop-nav__logo {
  --logo-accent: rgb(var(--v-theme-background));
  --logo-ink: rgb(var(--v-theme-background));
}

/* Rayon à l'appui du bouton d'accueil. Vuetify le pose avec `.v-btn:active` dans sa couche `vuetify-components`, qu'une règle de couche
   supérieure ou non superposée écrase ; ce style, hors de toute couche, l'emporte. */
.desktop-nav__home {
  transition: border-radius 0.2s cubic-bezier(0.2, 0, 0, 1);
}

.desktop-nav__home:active {
  border-radius: 16px;
}
</style>
