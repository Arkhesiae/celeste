<template>
  <!-- TEMPORARY(welcome-1.0) : fenêtre d'accueil de la version 1.0 en quatre étapes (bienvenue, nouveautés, bugs corrigés, par où commencer),
       montrée une seule fois par compte et par appareil, à la première arrivée sur le tableau de bord. Pour la retirer : supprimer ce fichier
       et son usage dans `pages/(tabs)/dashboard.vue`. Le contenu reprend `data/patchNotes.js` (version 1.0).
       Animations : celles du site (ArtRadarRings, RadarBurst, ShapeBurst, LineBurst, ShapeBadge, `.tile`, les jetons de mouvement de
       styles/transitions.css), toutes coupées par prefers-reduced-motion. -->
  <GenericDialog ref="dialog" v-model="open" title="Céleste 1.0 est là" max-width="640" retain-focus>
    <template #content>
      <v-stepper
        v-model="current"
        flat
        hide-actions
        mobile-breakpoint="sm"
        bg-color="transparent"
        class="welcome-stepper"
      >
        <v-stepper-window class="mx-0">
          <!-- 1. Bienvenue -->
          <v-stepper-window-item :value="1"
            ><section class="welcome-stage" aria-labelledby="welcome-title">
              <ArtRadarRings
                tone="primary"
                :opacity="0.22"
                :decreasing="10"
                :rings="10"
                :origin="{ x: '-20%', y: '4%' }"
              />

              <ShapeBurst
                trigger="continuous"
                :count="9"
                :distance="46"
                :size="16"
                :opacity="0.6"
                class="welcome-stage__logo"
              >
                <Logo class="welcome-logo" width="120" height="120" />
              </ShapeBurst>

              <h3 id="welcome-title" class="welcome-title text-headline-small mb-2">
                Une pointe de magie sur vos remplas
              </h3>
              <p class="text-body-large text-medium-emphasis welcome-lead mb-4">
                Céleste fait peau neuve : de vraies nouvelles fonctions, et des bugs corrigés. Voici l'essentiel en
                quatre étapes.
              </p>
              <div class="welcome-counts">
                <v-chip color="primary" variant="flat" rounded="12" prepend-icon="mdi-star-four-points-outline">
                  Un plein de nouveautés
                </v-chip>
                <v-chip color="success" variant="flat" rounded="20" prepend-icon="mdi-bug-check-outline">
                  Des dizaines de bugs corrigés
                </v-chip>
              </div>
            </section>
          </v-stepper-window-item>
          <!-- 2. Les nouveautés -->
          <v-stepper-window-item :value="2"
            ><section aria-labelledby="features-title">
              <h3 id="features-title" class="text-title-medium mb-1">Quelques nouveautés</h3>
              <p class="text-body-medium text-medium-emphasis mb-4">Et bien d'autres encore</p>
              <ul class="welcome-list" role="list">
                <li v-for="(item, index) in FEATURES" :key="item.title" class="welcome-item" :style="{ '--i': index }">
                  <ShapeBurst :count="5" :distance="18" :size="12" :duration="700">
                    <v-sheet class="welcome-item__icon" rounded="lg" color="primaryContainer">
                      <v-icon :icon="item.icon" size="22" color="onPrimaryContainer" aria-hidden="true" />
                    </v-sheet>
                  </ShapeBurst>
                  <div class="d-flex flex-column min-width-0">
                    <span class="text-title-small">{{ item.title }}</span>
                    <span class="text-body-small text-medium-emphasis">{{ item.text }}</span>
                  </div>
                </li>
              </ul>
            </section>
          </v-stepper-window-item>
          <!-- 3. Les bugs corrigés -->
          <v-stepper-window-item :value="3"
            ><section aria-labelledby="fixes-title">
              <div class="d-flex align-center ga-3 mb-1">
                <ShapeBurst trigger="continuous" :count="4" :distance="16" :size="10" :opacity="0.55">
                  <v-chip size="default" color="success" rounded="16" variant="flat" prepend-icon="mdi-check"
                    >Les bugs corrigés</v-chip
                  >
                </ShapeBurst>
              </div>
              <p class="text-body-medium text-medium-emphasis mb-4">
                Plusieurs dizaines de corrections, dont notamment :
              </p>
              <ul class="welcome-list" role="list">
                <li v-for="(item, index) in BUG_FIXES" :key="item.title" class="welcome-item" :style="{ '--i': index }">
                  <ShapeBurst :count="5" :distance="18" :size="12" :duration="700">
                    <v-sheet class="welcome-item__icon" rounded="lg" color="secondaryContainer">
                      <v-icon :icon="item.icon" size="22" color="onSecondaryContainer" aria-hidden="true" />
                    </v-sheet>
                  </ShapeBurst>
                  <div class="d-flex flex-column min-width-0">
                    <span class="text-title-small">{{ item.title }}</span>
                    <span class="text-body-small text-medium-emphasis">{{ item.text }}</span>
                  </div>
                </li>
              </ul>
            </section>
          </v-stepper-window-item>
          <!-- 4. Par où commencer -->
          <v-stepper-window-item :value="4"
            ><section aria-labelledby="start-title">
              <h3 id="start-title" class="text-title-medium mb-1">Par où commencer ?</h3>
              <p class="text-body-medium text-medium-emphasis mb-4">
                Trois endroits pour faire le tour. Le parcours de découverte vous attend aussi en haut du tableau de
                bord.
              </p>

              <div class="start-grid">
                <button
                  v-for="(action, index) in START_ACTIONS"
                  :key="action.to"
                  type="button"
                  class="tile start-tile"
                  :style="{ '--i': index }"
                  @click="go(action.to)"
                >
                  <ShapeBadge :shape="action.shape" :tone="action.tone" size="48px">{{ index + 1 }}</ShapeBadge>
                  <span class="d-flex flex-column text-left min-width-0">
                    <span class="text-title-small">{{ action.title }}</span>
                    <span class="text-body-small text-medium-emphasis">{{ action.text }}</span>
                  </span>
                  <v-icon icon="mdi-arrow-right" size="20" class="start-tile__arrow flex-none" aria-hidden="true" />
                </button>
              </div>
            </section>
          </v-stepper-window-item>
        </v-stepper-window>

        <!-- Où j'en suis : une pastille par étape (VStepper sans titres) ; chacune ramène à son étape -->
        <v-stepper-header class="welcome-stepper__header">
          <template v-for="(name, index) in STEP_NAMES" :key="name">
            <v-divider v-if="index > 0" />
            <v-stepper-item
              :value="index + 1"
              :aria-label="`Étape ${index + 1} sur ${STEP_NAMES.length} : ${name}`"
              :complete="index < step"
              editable
              color="primary"
            />
          </template>
        </v-stepper-header>
      </v-stepper>
    </template>

    <template #footer>
      <LineBurst v-if="step === 0" trigger="hover" constrain>
        <v-btn variant="text" color="onBackground" @click="open = false">Passer</v-btn>
      </LineBurst>
      <v-btn v-else variant="text" color="onBackground" prepend-icon="mdi-arrow-left" @click="previous"
        >Précédent</v-btn
      >

      <ShapeBurst v-if="step < LAST_STEP" trigger="click" :count="8" :distance="34">
        <v-btn variant="flat" color="primary" append-icon="mdi-arrow-right" @click="next">Suivant</v-btn>
      </ShapeBurst>
      <ShapeBurst v-else trigger="click" :count="12" :distance="44">
        <v-btn variant="flat" color="primary" prepend-icon="mdi-rocket-launch-outline" @click="open = false">
          C'est parti
        </v-btn>
      </ShapeBurst>
    </template>
  </GenericDialog>
</template>

<script setup>
import { Temporal } from 'temporal-polyfill';
import { useAuthStore } from '@/stores/authStore.js';

// Une valeur par version et par compte : une version suivante pourra avoir sa propre fenêtre
const STORAGE_PREFIX = 'celeste:welcome-1.0:';
// Laisse le tableau de bord s'afficher avant d'ouvrir la fenêtre
const OPEN_DELAY_MS = 800;

const STEP_NAMES = ['Bienvenue', 'Les nouveautés', 'Les bugs corrigés', 'Par où commencer'];
const LAST_STEP = STEP_NAMES.length - 1;

// Les vraies nouvelles fonctions (data/patchNotes.js, « improvements »)
const FEATURES = [
  {
    icon: 'mdi-shield-check-outline',
    title: 'Le contrôle amélioré règles de repos',
    text: 'Sous le calendrier, les repos de 11 h non respectés, les semaines sans 35 h de repos et les séries trop longues sont listés.',
  },
  {
    icon: 'mdi-view-grid-outline',
    title: "La grille d'équipe",
    text: "Qui travaille quoi, sur 6, 12 ou 24 jours : seul ce qui s'écarte de la vacation habituelle est affiché.",
  },
  {
    icon: 'mdi-chart-line',
    title: 'Vos points : graphique et prévision',
    text: 'Un graphique de votre solde, une estimation à venir, et une prévision avant de publier une demande.',
  },
  {
    icon: 'mdi-medal-outline',
    title: 'Le parcours XP',
    text: "Des quêtes pour prendre l'application en main, des niveaux, et le badge « Remplaçant légende » à la clé.",
  },
  {
    icon: 'mdi-view-dashboard-outline',
    title: 'Un nouveau tableau de bord',
    text: 'Carte des centres, carte de chaleur des demandes, statistiques du centre, podium des remplaçants, et vos propres chiffres sur le profil.',
  },
  {
    icon: 'mdi-email-outline',
    title: 'Des e-mails refaits',
    text: 'Coordonnées de votre collègue dans chaque e-mail de demande, et un rappel la veille d’un remplacement.',
  },
];

// Les bugs corrigés (data/patchNotes.js, « bugFixes »), en une phrase chacun
const BUG_FIXES = [
  {
    icon: 'mdi-clock-outline',
    title: 'Jours et fuseaux horaires',
    text: 'Le jour d’une demande, d’un rappel ou d’une activation est celui de votre centre : plus de décalage autour de minuit.',
  },
  {
    icon: 'mdi-moon-waning-crescent',
    title: 'Repos de 35 h et règles de nuit',
    text: 'Le repos hebdomadaire, les journées VIC, les variantes et les affectations travaillées sont enfin bien comptés.',
  },
  {
    icon: 'mdi-history',
    title: 'Demandes passées',
    text: 'Une demande dont le jour est passé ne peut plus être publiée, acceptée, annulée ni abandonnée, et se clôt toute seule.',
  },
  {
    icon: 'mdi-swap-horizontal-circle-outline',
    title: 'Permutations et variantes',
    text: 'Une permutation affiche les vacations échangées, et la variante choisie est bien conservée.',
  },
  {
    icon: 'mdi-calendar-sync',
    title: 'Tours de service incohérents',
    text: 'Les vacations acceptées suivent un changement de tour, et une même activation ne peut plus être posée deux fois le même jour.',
  },
  {
    icon: 'mdi-login-variant',
    title: 'Connexion et chargement',
    text: 'Plus d’écran de chargement bloqué ni de déconnexion à tort après une session expirée ou un échec au démarrage.',
  },
  {
    icon: 'mdi-star-circle-outline',
    title: 'Points',
    text: 'Les transferts de points sont exécutés une seule fois, et le solde ne se perd plus quand deux mouvements se croisent.',
  },
  {
    icon: 'mdi-account-check-outline',
    title: 'Avatars et comptes',
    text: 'Les anciennes photos orphelines sont nettoyées, et un compte désactivé est refusé immédiatement.',
  },
];

const START_ACTIONS = [
  {
    to: '/planning/calendar',
    shape: 'hexagon',
    tone: 'primary',
    title: 'Mon planning',
    text: 'Ouvrir le calendrier et ses contrôles',
  },
  {
    to: '/demand-page/demands',
    shape: 'diamond',
    tone: 'secondary',
    title: 'Les demandes',
    text: 'Voir celles des autres, publier la mienne',
  },
  {
    to: '/information/patchnotes',
    shape: 'pentagon',
    tone: 'tertiary',
    title: 'Toutes les nouveautés',
    text: 'La liste complète de la version 1.0',
  },
];

const authStore = useAuthStore();
const router = useRouter();
const open = ref(false);
const dialog = ref(null);
const step = ref(0);
// VStepper compte les étapes à partir de 1
const current = computed({
  get: () => step.value + 1,
  set: (value) => (step.value = value - 1),
});

const next = () => (step.value = Math.min(step.value + 1, LAST_STEP));
const previous = () => (step.value = Math.max(step.value - 1, 0));

// Chaque étape s'ouvre en haut, quel que soit le défilement de la précédente
watch(step, () => nextTick(() => dialog.value?.scrollToTop()));

const storageKey = () => `${STORAGE_PREFIX}${authStore.userData?.userId ?? ''}`;
const read = () => {
  try {
    return localStorage.getItem(storageKey());
  } catch {
    // Stockage indisponible (navigation privée...) : la fenêtre s'affiche, sans mémoire
    return null;
  }
};

let timer = null;
onMounted(() => {
  if (!authStore.userData?.userId || read()) return;
  timer = setTimeout(() => (open.value = true), OPEN_DELAY_MS);
});
onBeforeUnmount(() => clearTimeout(timer));

// Quelle que soit la façon de la fermer (bouton, clic à côté, retour), elle ne revient plus
watch(open, (isOpen) => {
  if (isOpen) {
    step.value = 0;
    return;
  }
  try {
    localStorage.setItem(storageKey(), Temporal.Now.instant().toString());
  } catch {
    // Pas de mémoire : tant pis, elle reviendra à la prochaine ouverture
  }
});

const go = (path) => {
  open.value = false;
  router.push(path);
};
</script>

<style scoped>
/* ---- Étapes (VStepper) : la fenêtre n'a ni cadre ni marge, l'en-tête passe sous le contenu ---- */
.welcome-stepper {
  background: transparent;
}

.welcome-stepper__header {
  margin-top: 20px;
  box-shadow: none;
}

/* ---- Étape 1 : bienvenue ---- */
.welcome-stage {
  position: relative;
  isolation: isolate;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 24px 16px 32px;
  border-radius: 24px;
  background: rgba(var(--v-theme-primary), 0.07);
  text-align: center;
  overflow: hidden;
}

.welcome-stage__logo {
  margin: 28px 0 40px;
}

.welcome-title {
  text-wrap: balance;
}

.welcome-lead {
  max-width: 420px;
  text-wrap: pretty;
}

.welcome-counts {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 8px;
}

/* ---- Étapes 2 et 3 : listes ---- */
.welcome-list {
  display: flex;
  flex-direction: column;
  gap: 14px;
  margin: 0;
  padding: 0 0 8px;
  list-style: none;
}

.welcome-item {
  display: flex;
  align-items: flex-start;
  gap: 14px;
  padding: 8px;
  margin: -8px;
  border-radius: 16px;
  transition: background-color var(--motion-standard-default-effects);
}

.welcome-item__icon {
  display: flex;
  align-items: center;
  justify-content: center;
  flex: none;
  width: 40px;
  height: 40px;
  transition: transform var(--motion-expressive-fast-spatial);
}

/* Retours au survol : la ligne se teinte, l'icône se redresse avec un petit rebond */
@media (hover: hover) {
  .welcome-item:hover {
    background: rgba(var(--v-theme-primary), 0.07);
  }

  .welcome-item:hover .welcome-item__icon {
    transform: rotate(-8deg) scale(1.12);
  }
}

/* ---- Étape 4 : par où commencer ---- */
.start-grid {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding-bottom: 8px;
}

.start-tile {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 14px;
  width: 100%;
  padding: 14px 16px;
  --tile-radius: 20px;
}

.start-tile__arrow {
  transition: transform var(--motion-expressive-fast-spatial);
}

@media (hover: hover) {
  .start-tile:hover .start-tile__arrow {
    transform: translateX(4px);
  }
}

/* ---- Mouvements : coupés sous prefers-reduced-motion ---- */
@media (prefers-reduced-motion: no-preference) {
  /* Arrivée en cascade : chaque ligne monte et apparaît un peu après la précédente */
  .welcome-item,
  .start-tile {
    animation: welcome-in var(--motion-expressive-slow-spatial) both;
    animation-delay: calc(120ms + var(--i) * 80ms);
  }

  .welcome-logo {
    animation: welcome-logo var(--motion-expressive-slow-spatial) 150ms both;
  }

  .welcome-title,
  .welcome-lead,
  .welcome-counts {
    animation: welcome-in var(--motion-expressive-slow-spatial) 350ms both;
  }

  .welcome-lead {
    animation-delay: 480ms;
  }

  .welcome-counts {
    animation-delay: 600ms;
  }
}

@keyframes welcome-in {
  from {
    opacity: 0;
    transform: translateY(14px);
  }
}

@keyframes welcome-logo {
  from {
    opacity: 0;
    transform: scale(0.6) rotate(-12deg);
  }
}
</style>
