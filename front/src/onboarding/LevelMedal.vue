<template>
  <!-- La médaille d'un niveau : un hexagone de métal dessiné à plat. Biseau en dégradés opposés, reflet à bord net sur le haut, bande de
       lumière qui passe de temps en temps et quelques éclats. Le dessin est décoratif ; le contenu (chiffre ou icône) reste du vrai contenu -->
  <span class="medal" :class="{ 'medal--still': still }" :style="[metalVars(metal), { '--medal-size': `${size}px` }]">
    <svg class="medal__art" viewBox="-50 -50 100 100" aria-hidden="true">
      <defs>
        <linearGradient :id="`${id}-rim`" gradientUnits="userSpaceOnUse" x1="-34" y1="-42" x2="34" y2="42">
          <stop offset="0" class="stop-light" />
          <stop offset="0.5" class="stop-base" />
          <stop offset="0.62" class="stop-light" />
          <stop offset="1" class="stop-dark" />
        </linearGradient>
        <linearGradient :id="`${id}-face`" gradientUnits="userSpaceOnUse" x1="-28" y1="-34" x2="28" y2="34">
          <stop offset="0" class="stop-shade" />
          <stop offset="0.55" class="stop-base" />
          <stop offset="1" class="stop-shade" />
        </linearGradient>
        <linearGradient :id="`${id}-beam`" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stop-color="#fff" stop-opacity="0" />
          <stop offset="0.5" stop-color="#fff" stop-opacity="0.9" />
          <stop offset="1" stop-color="#fff" stop-opacity="0" />
        </linearGradient>
        <linearGradient :id="`${id}-prism`" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stop-color="#ff9ad5" />
          <stop offset="0.35" stop-color="#b9a4ff" />
          <stop offset="0.65" stop-color="#7ff3e1" />
          <stop offset="1" stop-color="#fff2a8" />
        </linearGradient>
        <clipPath :id="`${id}-outer`"><path :d="OUTER" /></clipPath>
        <clipPath :id="`${id}-inner`"><path :d="INNER" /></clipPath>
      </defs>

      <path :d="OUTER" :fill="`url(#${id}-rim)`" />
      <path :d="INNER" :fill="`url(#${id}-face)`" />

      <g :clip-path="`url(#${id}-inner)`">
        <!-- Taille du diamant : facettes claires et sombres, et un voile irisé au dernier niveau -->
        <template v-if="metal === 'diamond'">
          <path
            v-for="(facet, index) in FACETS"
            :key="index"
            :d="facet"
            :fill="index % 2 ? '#1d5f8f' : '#fff'"
            opacity="0.2"
          />
          <rect
            v-if="prismatic"
            class="medal__prism"
            x="-50"
            y="-50"
            width="100"
            height="100"
            :fill="`url(#${id}-prism)`"
          />
        </template>
        <!-- Le reflet : la moitié haute, coupée en biais, puis un filet parallèle -->
        <path d="M-50 -50H50V-24L-50 14Z" fill="#fff" opacity="0.22" />
        <path d="M-50 21L50 -17V-12L-50 26Z" fill="#fff" opacity="0.14" />
      </g>
      <path :d="INNER" fill="none" class="medal__edge" stroke-width="1.5" />

      <g :clip-path="`url(#${id}-outer)`">
        <g class="medal__beam">
          <rect x="-13" y="-70" width="26" height="140" :fill="`url(#${id}-beam)`" transform="rotate(24)" />
        </g>
      </g>

      <g
        v-for="(spark, index) in sparks"
        :key="index"
        :transform="`translate(${spark.x} ${spark.y}) scale(${spark.scale})`"
      >
        <path class="medal__spark" :style="{ animationDelay: `${spark.delay}s` }" :d="SPARK" fill="#fff" />
      </g>
    </svg>
    <span class="medal__content"><slot /></span>
  </span>
</template>

<script setup>
import { roundedPolygonPath } from '@/utils/artShapes';
import { METALS, metalVars } from './metals';

const props = defineProps({
  metal: { type: String, required: true, validator: (value) => value in METALS },
  /** Le dernier niveau : un diamant irisé */
  prismatic: { type: Boolean, default: false },
  size: { type: Number, default: 56 },
  /** Sans animation (listes) */
  still: { type: Boolean, default: false },
});

const hexagon = (radius, fillet) => roundedPolygonPath({ sides: 6, radius, fillet });
const OUTER = hexagon(49, 9);
const INNER = hexagon(39, 7);
const SPARK = 'M0 -9Q1.2 -1.2 9 0Q1.2 1.2 0 9Q-1.2 1.2 -9 0Q-1.2 -1.2 0 -9Z';

// Six facettes du centre vers les côtés
const corner = (index) => {
  const angle = ((60 * index - 90) * Math.PI) / 180;
  return `${(Math.cos(angle) * 44).toFixed(1)} ${(Math.sin(angle) * 44).toFixed(1)}`;
};
const FACETS = Array.from({ length: 6 }, (_, index) => `M0 0L${corner(index)}L${corner(index + 1)}Z`);

// Plus le métal est précieux, plus il scintille
const SPARKS = [
  { x: -24, y: -26, scale: 0.9, delay: 1 },
  { x: 30, y: 17, scale: 0.65, delay: 3.5 },
  { x: 21, y: -31, scale: 0.55, delay: 6 },
];
const SPARK_COUNT = { iron: 0, bronze: 1, silver: 1, gold: 2, platinum: 2, diamond: 3 };
const sparks = computed(() => SPARKS.slice(0, SPARK_COUNT[props.metal]));

// Des identifiants propres à chaque médaille, utilisables dans `url(#...)`
const id = `medal-${useId().replace(/[^a-zA-Z0-9-]/g, '')}`;
</script>

<style scoped>
.medal {
  position: relative;
  display: inline-grid;
  place-items: center;
  flex: none;
  width: var(--medal-size);
  height: var(--medal-size);
  filter: drop-shadow(0 2px 3px rgba(0, 0, 0, 0.3));
}

.medal__art {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}

/* Dégradés peu contrastés : les extrêmes sont ramenés vers la teinte du métal */
.stop-light {
  stop-color: color-mix(in srgb, var(--metal-light) 70%, var(--metal-base));
}

.stop-base {
  stop-color: var(--metal-base);
}

.stop-dark {
  stop-color: color-mix(in srgb, var(--metal-dark) 75%, var(--metal-base));
}

.stop-shade {
  stop-color: color-mix(in srgb, var(--metal-dark) 30%, var(--metal-base));
}

.medal__edge {
  stroke: var(--metal-light);
  opacity: 0.7;
}

.medal__content {
  position: relative;
  color: var(--metal-ink);
  font-size: calc(var(--medal-size) * 0.38);
  font-weight: 800;
  line-height: 1;
  text-shadow: 0 1px 1px var(--metal-glint);
}

.medal__beam {
  opacity: 0;
  animation: medal-beam 9s ease-in-out infinite;
}

.medal__prism {
  opacity: 0.3;
  animation: medal-prism 9s ease-in-out infinite alternate;
}

.medal__spark {
  opacity: 0;
  animation: medal-spark 9s ease-in-out infinite;
}

@keyframes medal-beam {
  0% {
    opacity: 1;
    transform: translateX(-85px);
  }
  15% {
    opacity: 1;
    transform: translateX(85px);
  }
  16%,
  100% {
    opacity: 0;
    transform: translateX(85px);
  }
}

@keyframes medal-prism {
  from {
    opacity: 0.12;
    transform: translate(-14px, -14px) scale(1.3);
  }
  to {
    opacity: 0.45;
    transform: translate(14px, 14px) scale(1.3);
  }
}

@keyframes medal-spark {
  0%,
  10%,
  100% {
    opacity: 0;
    transform: scale(0.2) rotate(0deg);
  }
  5% {
    opacity: 1;
    transform: scale(1) rotate(45deg);
  }
}

.medal--still .medal__beam,
.medal--still .medal__spark,
.medal--still .medal__prism {
  animation: none;
}

@media (prefers-reduced-motion: reduce) {
  .medal__beam,
  .medal__spark {
    animation: none;
  }

  .medal__prism {
    animation: none;
  }
}
</style>
