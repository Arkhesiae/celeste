<template>
  <!-- Effervescence : de petites formes d'ambiance (`ArtTarget`) naissent au bas de la zone, montent en zigzaguant comme des bulles et s'effacent
       en route, sans fin ; avec `floating`, elles ne montent plus mais flottent sur place, en dérivant lentement. Cousine de `ShapeBurst`, qui les fait jaillir autour d'un élément. Posée hors du flux, elle remplit son parent (qui doit
       être `position: relative; isolation: isolate`) et passe derrière son contenu. Décorative (`aria-hidden`, sans effet sur les clics) ; rien
       n'est dessiné avec `prefers-reduced-motion`. -->
  <span
    class="shape-fizz"
    :class="{ 'shape-fizz--floating': floating }"
    :style="{ '--fizz-opacity': opacity }"
    aria-hidden="true"
  >
    <span v-for="bubble in bubbles" :key="bubble.id" class="shape-fizz__bubble" :style="bubble.style">
      <ArtTarget
        class="shape-fizz__shape"
        :shape="bubble.shape"
        :tone="bubble.tone"
        :outlined="bubble.outlined"
        :rotation="bubble.rotation"
      />
    </span>
  </span>
</template>

<script setup>
import { randomShape } from '@/utils/artShapes.js';

const props = defineProps({
  // Nombre de bulles en même temps
  count: {
    type: Number,
    default: 22,
  },
  // Les formes flottent dans la zone au lieu de monter (`duration` est alors sans effet)
  floating: {
    type: Boolean,
    default: false,
  },
  // Taille d'une bulle, tirée entre ces deux valeurs (pixels, contour d'ensemble) : les petites sont les plus nombreuses
  minSize: {
    type: Number,
    default: 8,
  },
  maxSize: {
    type: Number,
    default: 22,
  },
  // Durée moyenne d'une montée, en millisecondes : chaque bulle a la sienne, à ± 35 %
  duration: {
    type: Number,
    default: 5800,
  },
  // Opacité maximale (0 à 1)
  opacity: {
    type: Number,
    default: 0.7,
  },
  // Formes tirées au hasard ; une forme répétée a plus de chances d'être tirée (surtout des ronds : des bulles)
  shapes: {
    type: Array,
    default: () => ['circle', 'circle', 'circle', 'circle', 'hexagon', 'diamond', 'triangle'],
  },
  // Couleurs du thème tirées au hasard (celles de `randomShape` sans valeur)
  tones: {
    type: Array,
    default: undefined,
  },
});

const between = (min, max) => min + Math.random() * (max - min);

const makeBubble = (index) => {
  const shape = randomShape({ size: 18, kinds: props.shapes, tones: props.tones, outlinedChance: 0.25 });
  const duration = Math.round(props.duration * between(0.65, 1.35));
  return {
    id: index,
    shape: shape.kind,
    tone: shape.tone,
    outlined: shape.outlined,
    rotation: shape.rotation,
    style: {
      // Une bulle par tranche de la largeur, placée au hasard dedans : pas de paquets ni de trous
      left: `${(((index + Math.random()) / props.count) * 100).toFixed(1)}%`,
      '--fizz-size': `${Math.round(props.minSize + Math.random() ** 2 * (props.maxSize - props.minSize))}px`,
      // Jusqu'où elle monte avant d'avoir disparu, en % de la hauteur de la zone
      '--fizz-rise': Math.round(between(45, 95)),
      '--fizz-duration': `${duration}ms`,
      // Délai négatif : à l'affichage, chaque bulle est déjà quelque part sur son trajet
      '--fizz-delay': `-${Math.round(Math.random() * duration)}ms`,
      '--fizz-wobble': `${between(3, 9).toFixed(1)}px`,
      '--fizz-wobble-duration': `${Math.round(between(700, 1500))}ms`,
      '--fizz-turn': `${Math.round(between(-60, 60))}deg`,
    },
  };
};

// Une forme qui flotte : posée quelque part dans la zone, elle fait lentement une petite boucle et revient à sa place
const makeFloater = (index) => {
  const bubble = makeBubble(index);
  const duration = Math.round(between(9000, 18000));
  const drift = () => `${between(-26, 26).toFixed(1)}px`;
  return {
    ...bubble,
    style: {
      ...bubble.style,
      top: `${between(8, 88).toFixed(1)}%`,
      '--fizz-duration': `${duration}ms`,
      '--fizz-delay': `-${Math.round(Math.random() * duration)}ms`,
      '--fizz-x1': drift(),
      '--fizz-y1': drift(),
      '--fizz-x2': drift(),
      '--fizz-y2': drift(),
      '--fizz-wobble': '0px',
      '--fizz-wobble-duration': `${Math.round(between(4000, 8000))}ms`,
    },
  };
};

const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

// Tirées à l'affichage, puis de nouveau seulement quand `count`, `duration` ou `floating` change ; aucune pour qui demande moins de mouvement
const bubbles = computed(() => {
  if (reducedMotion) return [];
  const make = props.floating ? makeFloater : makeBubble;
  return Array.from({ length: props.count }, (_, index) => make(index));
});
</script>

<style scoped>
/* La zone : sa hauteur sert d'unité à la montée (`cqh`), d'où `container-type: size` */
.shape-fizz {
  position: absolute;
  inset: 0;
  z-index: -1;
  overflow: hidden;
  container-type: size;
  pointer-events: none;
}

/* La bulle monte ; la forme, à l'intérieur, zigzague à son propre rythme */
.shape-fizz__bubble {
  position: absolute;
  bottom: 0;
  width: var(--fizz-size);
  height: var(--fizz-size);
  margin-left: calc(var(--fizz-size) / -2);
  opacity: 0;
  animation: shape-fizz-rise var(--fizz-duration) cubic-bezier(0.35, 0.1, 0.7, 1) var(--fizz-delay) infinite;
}

.shape-fizz__shape {
  display: block;
  width: 100%;
  height: 100%;
  animation: shape-fizz-wobble var(--fizz-wobble-duration) ease-in-out var(--fizz-delay) infinite alternate;
}

/* Naît petite en bas, grossit en montant, puis s'efface avant d'arriver */
@keyframes shape-fizz-rise {
  0% {
    opacity: 0;
    transform: translateY(0) scale(0.3);
  }
  12% {
    opacity: var(--fizz-opacity);
  }
  55% {
    opacity: calc(var(--fizz-opacity) * 0.6);
  }
  100% {
    opacity: 0;
    transform: translateY(calc(var(--fizz-rise) * -1cqh)) scale(1);
  }
}

/* Flottement : la position vient du style en ligne (`top`, `left`), l'animation ne fait que tourner autour. Les noms de keyframes d'un style
   `scoped` sont réécrits par Vue : l'animation se choisit par une classe, jamais par une variable CSS */
.shape-fizz--floating .shape-fizz__bubble {
  bottom: auto;
  opacity: calc(var(--fizz-opacity) * 0.6);
  animation: shape-fizz-float var(--fizz-duration) ease-in-out var(--fizz-delay) infinite;
}

@keyframes shape-fizz-float {
  0%,
  100% {
    transform: translate(0, 0);
  }
  33% {
    transform: translate(var(--fizz-x1), var(--fizz-y1));
  }
  66% {
    transform: translate(var(--fizz-x2), var(--fizz-y2));
  }
}

@keyframes shape-fizz-wobble {
  from {
    transform: translateX(calc(var(--fizz-wobble) * -1)) rotate(calc(var(--fizz-turn) * -1));
  }
  to {
    transform: translateX(var(--fizz-wobble)) rotate(var(--fizz-turn));
  }
}

@media (prefers-reduced-motion: reduce) {
  .shape-fizz--floating .shape-fizz__bubble,
  .shape-fizz__bubble,
  .shape-fizz__shape {
    animation: none;
  }
}
</style>
