<template>
  <svg
    class="point-icon"
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 100 100"
    :width="size"
    :height="size"
    :style="{ '--point-color': `rgb(var(--v-theme-${color}))` }"
    aria-hidden="true"
  >
    <defs>
      <!-- Dégradés peu contrastés, comme les médailles des niveaux : bordure éclairée d'en haut à gauche, face pleine à peine nuancée -->
      <linearGradient :id="bevel" gradientUnits="userSpaceOnUse" x1="22" y1="22" x2="78" y2="78">
        <stop class="point-icon__light" offset="0" />
        <stop class="point-icon__base" offset="0.5" />
        <stop class="point-icon__light" offset="0.62" />
        <stop class="point-icon__dark" offset="1" />
      </linearGradient>
      <linearGradient :id="face" gradientUnits="userSpaceOnUse" x1="22" y1="22" x2="78" y2="78">
        <stop class="point-icon__shadow" offset="0" />
        <stop class="point-icon__base" offset="0.55" />
        <stop class="point-icon__shadow" offset="1" />
      </linearGradient>
      <linearGradient :id="beam" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stop-color="#fff" stop-opacity="0" />
        <stop offset="0.5" stop-color="#fff" stop-opacity="0.85" />
        <stop offset="1" stop-color="#fff" stop-opacity="0" />
      </linearGradient>
      <clipPath :id="clip"><path :d="DIAMOND" /></clipPath>
    </defs>
    <path :d="DIAMOND" :fill="`url(#${face})`" />
    <g :clip-path="`url(#${clip})`">
      <!-- Le reflet à bord net sur le haut -->
      <path d="M0 0H100V26L0 66Z" fill="#fff" opacity="0.2" />
    </g>
    <path :d="DIAMOND" fill="none" :stroke="`url(#${bevel})`" :stroke-width="border" stroke-linejoin="round" />
    <MiniMark class="point-icon__mark" x="40.17" y="19" width="19.66" height="62" />
    <g :clip-path="`url(#${clip})`">
      <g class="point-icon__beam">
        <rect x="37" y="-30" width="26" height="160" :fill="`url(#${beam})`" transform="rotate(24 50 50)" />
      </g>
    </g>
  </svg>
</template>

<script setup>
/** L'unité « point » : le petit logo (`MiniMark`) gravé dans un losange de métal à la couleur voulue, avec un reflet et une lumière qui passe une fois. */
import { useId } from 'vue';

defineProps({
  /** Côté du carré qui contient le losange, en pixels */
  size: { type: [Number, String], default: 22 },
  /** Nom d'une couleur du thème (`secondary`, `primary`, `error`...) */
  color: { type: String, default: 'secondary' },
  /** Épaisseur de la bordure, en % du côté (elle grandit avec l'icône) ; au-delà de 16 elle sort du cadre */
  border: { type: [Number, String], default: 3 },
});

const DIAMOND = 'M30 18Q50 -2 70 18L82 30Q102 50 82 70L70 82Q50 102 30 82L18 70Q-2 50 18 30Z';

// Chaque icône a ses propres dégradés : un identifiant partagé disparaîtrait avec la première icône masquée
const id = useId().replace(/[^a-zA-Z0-9-]/g, '');
const bevel = `point-bevel-${id}`;
const face = `point-face-${id}`;
const beam = `point-beam-${id}`;
const clip = `point-clip-${id}`;
</script>

<style scoped>
.point-icon {
  flex-shrink: 0;
  vertical-align: middle;
}

.point-icon__light {
  stop-color: color-mix(in srgb, var(--point-color) 55%, white);
}

.point-icon__base {
  stop-color: var(--point-color);
}

.point-icon__dark {
  stop-color: color-mix(in srgb, var(--point-color) 65%, black);
}

.point-icon__shadow {
  stop-color: color-mix(in srgb, var(--point-color) 86%, black);
}

/* Gravé : la même couleur, très assombrie */
.point-icon__mark {
  color: color-mix(in srgb, var(--point-color) 28%, black);
}

/* La lumière traverse une seule fois, à l'apparition de l'icône */
.point-icon__beam {
  opacity: 0;
  animation: point-beam 1.4s ease-in-out 0.4s 1;
}

@keyframes point-beam {
  from {
    opacity: 0.8;
    transform: translateX(-90px);
  }
  to {
    opacity: 0.8;
    transform: translateX(90px);
  }
}

@media (prefers-reduced-motion: reduce) {
  .point-icon__beam {
    animation: none;
  }
}
</style>
