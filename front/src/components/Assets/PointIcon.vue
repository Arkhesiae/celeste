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
      <!-- Lumière en haut à gauche, ombre en bas à droite -->
      <linearGradient :id="bevel" gradientUnits="userSpaceOnUse" x1="22" y1="22" x2="78" y2="78">
        <stop class="point-icon__light" offset="0" />
        <stop class="point-icon__edge" offset="0.5" />
        <stop class="point-icon__shade" offset="1" />
      </linearGradient>
      <linearGradient :id="face" gradientUnits="userSpaceOnUse" x1="22" y1="22" x2="78" y2="78">
        <stop class="point-icon__face-light" offset="0" />
        <stop class="point-icon__face-shade" offset="1" />
      </linearGradient>
    </defs>
    <path
      d="M30 18Q50 -2 70 18L82 30Q102 50 82 70L70 82Q50 102 30 82L18 70Q-2 50 18 30Z"
      :fill="`url(#${face})`"
      :stroke="`url(#${bevel})`"
      :stroke-width="border"
      stroke-linejoin="round"
    />
    <MiniMark class="point-icon__mark" x="40.17" y="19" width="19.66" height="62" />
  </svg>
</template>

<script setup>
/** L'unité « point » : le petit logo (`MiniMark`) dans un losange dont la bordure en dégradé simule un biseau. */
import { useId } from 'vue';

defineProps({
  /** Côté du carré qui contient le losange, en pixels */
  size: { type: [Number, String], default: 22 },
  /** Nom d'une couleur du thème (`secondary`, `primary`, `error`...) */
  color: { type: String, default: 'secondary' },
  /** Épaisseur de la bordure, en % du côté (elle grandit avec l'icône) ; au-delà de 16 elle sort du cadre */
  border: { type: [Number, String], default: 3 },
});

// Chaque icône a ses propres dégradés : un identifiant partagé disparaîtrait avec la première icône masquée
const id = useId();
const bevel = `point-bevel-${id}`;
const face = `point-face-${id}`;
</script>

<style scoped>
.point-icon {
  flex-shrink: 0;
  vertical-align: middle;
}

.point-icon__light {
  stop-color: color-mix(in srgb, var(--point-color) 50%, white);
}

.point-icon__edge {
  stop-color: var(--point-color);
}

.point-icon__shade {
  stop-color: color-mix(in srgb, var(--point-color) 45%, black);
}

.point-icon__face-light {
  stop-color: color-mix(in srgb, var(--point-color) 6%, rgb(var(--v-theme-background)));
}

.point-icon__face-shade {
  stop-color: color-mix(in srgb, var(--point-color) 24%, rgb(var(--v-theme-background)));
}

/* Un peu tiré vers la couleur du texte : une couleur claire se lit mal seule sur un fond pâle */
.point-icon__mark {
  color: color-mix(in srgb, var(--point-color) 70%, rgb(var(--v-theme-onBackground)));
}
</style>
