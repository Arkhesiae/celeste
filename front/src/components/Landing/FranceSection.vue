<template>
  <!-- Troisième section de la page d'accueil : la France et, au survol de Paris (ou au focus, ou au toucher), l'image du CRNA qui glisse sur le côté.
       Contour issu de src/assets/map/countries.json (Natural Earth), projeté une fois pour toutes (voir la rubrique « Landing » de CLAUDE.md). -->
  <v-row class="px-4 py-16 mt-16 align-center france-section">
    <v-col cols="12" md="6" class="d-flex justify-center">
      <v-card flat color="surfaceContainer" class="france-section__card pa-4">
        <svg viewBox="0 0 520 520" role="group" aria-label="Carte de la France" class="france-section__map">
          <path class="france-section__land" :d="FRANCE_OUTLINE_PATH" />

          <!-- Paris : zone sensible, halo qui palpite et point -->
          <g
            class="france-section__city"
            :class="{ 'france-section__city--active': active }"
            role="button"
            tabindex="0"
            aria-label="Paris : afficher l'image du CRNA"
            :aria-pressed="active"
            @mouseenter="active = true"
            @mouseleave="active = false"
            @focus="active = true"
            @blur="active = false"
            @click="active = !active"
            @keydown.enter.prevent="active = !active"
            @keydown.space.prevent="active = !active"
          >
            <circle class="france-section__hit" cx="258.5" cy="141.1" r="26" />
            <circle class="france-section__halo" cx="258.5" cy="141.1" r="14" />
            <circle class="france-section__dot" cx="258.5" cy="141.1" r="5" />
          </g>
        </svg>
      </v-card>
    </v-col>

    <v-col cols="12" md="6" class="d-flex align-center">
      <!-- L'image arrive de la carte (par la gauche) quand Paris est survolé, repart de la même façon ; sans survol, une invitation -->
      <Transition name="france-section-slide" mode="out-in">
        <div v-if="active" key="image" class="france-section__panel">
          <div class="france-section__photo" role="img" aria-label="Le CRNA">
            <img :src="siteImage" alt="" class="france-section__image" draggable="false" />
          </div>
          <div class="text-title-large font-weight-bold mt-4">CRNA</div>
          <div class="text-body-medium text-medium-emphasis">Paris</div>
        </div>
        <div v-else key="hint" class="france-section__panel france-section__panel--hint">
          <v-icon icon="mdi-cursor-default-click-outline" color="primary" size="28" class="mb-3" />
          <div class="text-title-large font-weight-bold">Partout en France</div>
          <div class="text-body-medium text-medium-emphasis mt-1">Survolez Paris pour découvrir le CRNA.</div>
        </div>
      </Transition>
    </v-col>
  </v-row>
</template>

<script setup>
import siteImage from '@/assets/CRNA.png';
import { FRANCE_OUTLINE_PATH } from '@/assets/map/franceOutline.js';

const active = ref(false);
</script>

<style scoped>
.france-section__card {
  width: 100%;
  max-width: 460px;
}

.france-section__map {
  display: block;
  width: 100%;
  height: auto;
}

.france-section__land {
  fill: color-mix(in srgb, rgb(var(--v-theme-primary)) 14%, transparent);
  stroke: color-mix(in srgb, rgb(var(--v-theme-primary)) 70%, transparent);
  stroke-width: 1.5;
  stroke-linejoin: round;
}

/* Paris : le point grossit et le halo s'élargit quand la ville est active */
.france-section__city {
  cursor: pointer;
  outline: none;
}

.france-section__hit {
  fill: transparent;
}

.france-section__halo,
.france-section__dot {
  fill: rgb(var(--v-theme-primary));
  transform-box: fill-box;
  transform-origin: center;
  transition: transform 0.3s cubic-bezier(0.2, 0, 0, 1);
}

.france-section__halo {
  opacity: 0.22;
  animation: france-section-pulse 2.8s ease-in-out infinite;
}

.france-section__city--active .france-section__dot,
.france-section__city:focus-visible .france-section__dot {
  transform: scale(1.5);
}

.france-section__city--active .france-section__halo,
.france-section__city:focus-visible .france-section__halo {
  animation: none;
  transform: scale(2);
}

.france-section__city:focus-visible .france-section__hit {
  stroke: rgb(var(--v-theme-primary));
  stroke-width: 2;
}

@keyframes france-section-pulse {
  0%,
  100% {
    transform: scale(1);
  }
  50% {
    transform: scale(1.5);
  }
}

.france-section__panel {
  width: 100%;
  max-width: 460px;
}

.france-section__panel--hint {
  padding: 24px 8px;
}

/* Le CRNA : l'image d'origine a beaucoup de marge transparente, on cadre son contenu (centré vers 38 % / 44 % de l'image) */
.france-section__photo {
  position: relative;
  overflow: hidden;
  aspect-ratio: 16 / 9;
  border-radius: 24px;
  background: rgb(var(--v-theme-surfaceContainer));
}

.france-section__image {
  position: absolute;
  top: -85%;
  left: -21.6%;
  width: 190%;
  max-width: none;
  user-select: none;
}

/* Glissement latéral : l'image vient de la gauche (côté carte) et s'efface vers elle */
.france-section-slide-enter-active,
.france-section-slide-leave-active {
  transition:
    opacity 0.3s ease,
    transform 0.35s cubic-bezier(0.2, 0, 0, 1);
}

.france-section-slide-enter-from,
.france-section-slide-leave-to {
  opacity: 0;
  transform: translateX(-32px);
}

@media (prefers-reduced-motion: reduce) {
  .france-section__halo {
    animation: none;
  }
  .france-section-slide-enter-active,
  .france-section-slide-leave-active {
    transition: opacity 0.15s ease;
  }
  .france-section-slide-enter-from,
  .france-section-slide-leave-to {
    transform: none;
  }
}
</style>
