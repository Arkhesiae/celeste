<template>
  <v-slide-y-reverse-transition>
    <div
      v-if="open && smAndDown"
      class="d-flex w-100 position-fixed"
      style="
        margin-top: calc(64px + var(--safe-area-top));
        height: calc(100dvh - 64px - var(--safe-area-top) - var(--safe-area-bottom));
        z-index: 4000 !important;
        top: 0;
        left: 0;
      "
    >
      <v-card
        class="pa-0 px-6 d-flex flex-column align-center flex-0-0 rounded-0 w-100 h-100"
        tile
        color="background"
        flat
        style="overflow-y: auto"
      >
        <!-- Utilisateur : ouvre le profil ; le bouton à droite déconnecte -->
        <v-scale-transition appear>
          <v-card
            v-if="isLoggedIn"
            max-width="400px"
            color="surfaceContainer"
            flat
            rounded="100"
            class="flex-0-0 my-16 pa-4 d-flex justify-space-between"
            width="100%"
            @click="handleClick(`/profile/${authStore.userData.userId}`)"
          >
            <div class="d-flex justify-space-between align-center ga-2 pl-2">
              <UserAvatar :size="32" :badge="missingPhone" />

              <div class="d-flex flex-column ml-2 min-width-0">
                <span class="text-title-small">{{ firstName }}</span>
                <span class="text-title-small">
                  <b>{{ lastName }}</b>
                </span>
              </div>
            </div>

            <!-- Le niveau à côté de la déconnexion, pas sous le nom : la carte garde sa hauteur -->
            <div class="d-flex align-center ga-1 min-width-0">
              <LevelTag v-if="progress && authStore.userData.centerId" :xp="progress.xp" />
              <v-btn
                color="error"
                variant="text"
                icon="mdi-logout"
                aria-label="Se déconnecter"
                @click.stop="handleLogout"
              />
            </div>
          </v-card>
        </v-scale-transition>

        <div class="d-flex w-100 flex-column" style="max-width: 400px">
          <v-fade-transition v-if="isLoggedIn" appear>
            <!-- Les boutons du rail du bureau (VNavigationBtn), en ligne : icône et titre dans la pastille ; mêmes entrées que le bas du rail -->
            <nav class="d-flex flex-column ga-1" aria-label="Aide et réglages">
              <VNavigationBtn
                v-for="navItem in secondaryItems"
                :key="navItem.title"
                :to="navItem.path"
                :active="navItem.isActive"
                :icon="navItem.iconInactive"
                :active-icon="navItem.iconActive"
                :text="navItem.title"
                color="primary"
                base-color="onBackground"
                @click="openLink(navItem)"
              />
            </nav>
          </v-fade-transition>

          <v-btn
            v-else
            class="my-8"
            variant="flat"
            rounded="lg"
            color="onBackground"
            append-icon="mdi-arrow-right"
            width="100%"
            style="height: 48px; border-radius: 16px !important"
            @click="handleClick('/login')"
          >
            Se connecter
          </v-btn>

          <!-- Liens externes -->
          <v-list nav class="d-flex justify-space-around align-center pt-8 text-body-small" bg-color="background">
            <template v-for="(link, index) in externalLinks" :key="link.href">
              <v-divider v-if="index > 0" vertical />
              <a
                :href="link.href"
                target="_blank"
                rel="noopener noreferrer"
                class="d-flex"
                style="color: inherit; text-decoration: none"
              >
                <span>{{ link.title }}</span>
                <v-icon class="text-medium-emphasis ml-3"> mdi-open-in-new </v-icon>
              </a>
            </template>
          </v-list>

          <div class="d-flex align-center ma-6 justify-space-evenly">
            <span class="text-primary text-body-small font-weight-bold">Celeste</span>
          </div>
        </div>
      </v-card>
    </div>
  </v-slide-y-reverse-transition>
</template>

<script setup>
import { storeToRefs } from 'pinia';
import { useDisplay } from 'vuetify';
import { useAuthStore } from '@/stores/authStore.js';
import { useDirectory } from '@/queries/users';
import LevelTag from '@/onboarding/LevelTag.vue';
import { useOnboarding } from '@/onboarding/queries';
import { VNavigationBtn } from 'vuetify/labs/VNavigationBtn';
import { useNavigationItems } from '@/composables/useNavigationItems.js';

// Le tiroir ouvert ou fermé : le `v-model` du parent
const open = defineModel({ type: Boolean, required: true });

const router = useRouter();
const { smAndDown } = useDisplay();
const authStore = useAuthStore();
const { users } = useDirectory();
const { progress } = useOnboarding();

const { isLoggedIn } = storeToRefs(authStore);
const missingPhone = computed(() => !authStore.userData?.phone);

// Les pages principales sont dans la barre du bas ; le tiroir porte le reste, comme le bas du rail du bureau
const { secondaryItems } = useNavigationItems();

const externalLinks = [
  { title: 'Icnagenda', href: 'https://icnagenda.FR' },
  { title: 'Olafatco', href: 'https://olafatco.dsna.aviation-civile.gouv.fr/gerer-la-licence' },
];

const userInfo = computed(() => users.value.find((user) => user._id === authStore.userData.userId));
const firstName = computed(() => {
  const name = userInfo.value?.name ?? '';
  return name.charAt(0).toUpperCase() + name.slice(1);
});
const lastName = computed(() => userInfo.value?.lastName?.toUpperCase() ?? '');

const handleClick = (path) => {
  router.push({ path });
  open.value = false;
};

// Le bouton navigue lui-même (`to`) ; une entrée sans page (l'assistance) ouvre sa fenêtre. Le tiroir se ferme dans les deux cas
const openLink = (navItem) => {
  navItem.action?.();
  open.value = false;
};

const handleLogout = async () => {
  await authStore.logOut();
  open.value = false;
  await router.push({ path: '/login', replace: true });
};
</script>
