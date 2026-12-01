<template>
  <!-- Le fond de la carte « points » : le solde passé (trait plein), son évolution estimée (tirets), le zéro, le solde minimal (trait
       rouge), les mois et, là où le solde change à cause d’une demande, son icône.
       Pas de survol (le détail est dans l'historique des transactions) : tout est dit dans le libellé pour les lecteurs d'écran. -->
  <div class="points-track" role="img" :aria-label="label">
    <div class="points-track__plot">
      <svg class="points-track__svg" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <linearGradient :id="fadeId" x1="0" x2="0" y1="0" y2="1">
            <stop class="points-track__shade" offset="0" stop-opacity="0.16" />
            <stop class="points-track__shade" offset="1" stop-opacity="0" />
          </linearGradient>
        </defs>
        <path :d="areaPath" :fill="`url(#${fadeId})`" />
        <line class="points-track__zero" x1="0" x2="100" :y1="zeroY" :y2="zeroY" />
        <line class="points-track__min" x1="0" x2="100" :y1="minY" :y2="minY" />
        <path class="points-track__past" :d="pastPath" />
        <path class="points-track__future" :d="futurePath" />
      </svg>

      <span
        v-for="marker in demandMarkers"
        :key="marker.key"
        class="points-track__demand"
        :class="{ 'points-track__demand--pending': marker.pending }"
        :style="{ left: `${marker.x}%`, top: `${marker.y}%` }"
        aria-hidden="true"
      >
        <v-icon :icon="DEMAND_ICONS[marker.demand]" size="12" />
      </span>
      <span class="points-track__label points-track__label--zero" :style="{ top: `${zeroY}%` }" aria-hidden="true"
        >0</span
      >

      <span class="dot dot--primary points-track__now" :style="{ left: `${NOW_X}%`, top: `${yOf(balance)}%` }" />
      <span class="points-track__label points-track__label--min" :style="{ top: `${minY}%` }" aria-hidden="true">
        min. {{ MIN_POINTS_BALANCE }}
      </span>
      <span
        v-if="track.estimate !== null"
        class="points-track__label points-track__label--estimate"
        :style="{ top: `${yOf(track.estimate)}%` }"
        aria-hidden="true"
      >
        prévu {{ track.estimate }}
      </span>
    </div>

    <div class="points-track__months" aria-hidden="true">
      <span v-for="month in months" :key="month.at" class="points-track__month" :style="{ left: `${month.x}%` }">
        {{ month.label }}
      </span>
    </div>
  </div>
</template>

<script setup>
import { buildPointsTrack, monthStarts } from '@/utils/pointsTrack';
import { MIN_POINTS_BALANCE } from '@/config/limits';

const props = defineProps({
  balance: { type: Number, required: true },
  // Les transactions de `useTransactions`
  transactions: { type: Array, required: true },
});

// En % de la zone : le passé en occupe les deux tiers environ, quelles que soient les durées ; chaque partie est à l'échelle du temps
const NOW_X = 68;
const TOP = 10;
const BOTTOM = 86;
// Écart minimal entre le haut de l'échelle et le solde minimal, pour qu'un solde proche du minimum reste lisible
const MIN_RANGE = 20;

// Les mêmes icônes que les boutons d'une demande
const DEMAND_ICONS = { replacement: 'mdi-account-arrow-left-outline', swap: 'mdi-swap-horizontal' };
// Écarts minimaux, en % de la largeur : entre deux icônes, entre deux noms de mois, et avec les bords estompés
const MARKER_GAP = 7;
const MONTH_GAP = 10;
const EDGE = 5;

// Un identifiant par carte : il peut y en avoir deux à l’écran (page et panneau du tableau de bord)
const fadeId = `points-fade-${useId()}`;

const track = computed(() => buildPointsTrack(props.balance, props.transactions));

// L'échelle contient toujours le solde minimal
const range = computed(() => {
  const values = [...track.value.past, ...track.value.future].map((step) => step.points);
  const low = Math.min(MIN_POINTS_BALANCE, ...values);
  return { low, high: Math.max(low + MIN_RANGE, 0, ...values) };
});

const yOf = (points) => {
  const { low, high } = range.value;
  return TOP + ((high - points) / (high - low)) * (BOTTOM - TOP);
};
const minY = computed(() => yOf(MIN_POINTS_BALANCE));
const zeroY = computed(() => yOf(0));

const scale = (from, to, left, right) => (at) => left + ((at - from) / (to - from || 1)) * (right - left);

// En paliers : le solde ne change qu'au moment d'un transfert
const stepPath = (steps, xOf, right) =>
  steps
    .map((step, index) =>
      index
        ? `H${xOf(step.at).toFixed(2)}V${yOf(step.points).toFixed(2)}`
        : `M${xOf(step.at).toFixed(2)},${yOf(step.points).toFixed(2)}`,
    )
    .join('') + `H${right}`;

const pastX = computed(() => scale(track.value.start, track.value.now, 0, NOW_X));
const futureX = computed(() => scale(track.value.now, track.value.end, NOW_X, 100));
const xAt = (at) => (at <= track.value.now ? pastX.value(at) : futureX.value(at));

const pastPath = computed(() => stepPath(track.value.past, pastX.value, NOW_X));
const futurePath = computed(() => stepPath(track.value.future, futureX.value, 100));

// Du plus proche d'aujourd'hui au plus lointain : quand deux icônes se toucheraient, la plus proche reste
const demandMarkers = computed(() => {
  const toMarkers = (steps, xOf, pending) =>
    steps
      .filter((step) => step.demand)
      .map((step) => ({
        key: `${pending}-${step.at}-${step.points}`,
        demand: step.demand,
        pending,
        x: xOf(step.at),
        y: yOf(step.points),
        at: step.at,
      }));
  const candidates = [
    ...toMarkers(track.value.past, pastX.value, false),
    ...toMarkers(track.value.future, futureX.value, true),
  ].sort((a, b) => Math.abs(a.at - track.value.now) - Math.abs(b.at - track.value.now));
  return candidates.reduce((kept, marker) => {
    const free =
      marker.x >= EDGE && marker.x <= 100 - EDGE && kept.every((other) => Math.abs(other.x - marker.x) >= MARKER_GAP);
    return free ? [...kept, marker] : kept;
  }, []);
});

// Les deux parties n'ont pas la même échelle : un mois trop près du précédent n'est pas nommé
const months = computed(() =>
  monthStarts(track.value.start, track.value.end).reduce((kept, month) => {
    const x = xAt(month.at);
    const free = x >= EDGE && x <= 100 - EDGE && (!kept.length || x - kept.at(-1).x >= MONTH_GAP);
    return free ? [...kept, { ...month, x }] : kept;
  }, []),
);
const areaPath = computed(() => `${pastPath.value}V100H0Z`);

const label = computed(() => {
  const { past, estimate } = track.value;
  const parts = [`Évolution des points : de ${past[0].points} à ${props.balance} aujourd’hui`];
  if (estimate !== null) parts.push(`${estimate} estimés après les transactions en attente`);
  parts.push(`minimum autorisé ${MIN_POINTS_BALANCE}`);
  return parts.join(', ');
});
</script>

<style scoped>
/* Comme l'effervescence : hors du flux, derrière le contenu du parent (`position: relative; isolation: isolate`) */
.points-track {
  /* Un vrai rouge dans les deux thèmes : la couleur `error` du thème clair est un bordeaux sombre */
  --track-min: 229, 57, 53;
  position: absolute;
  /* Posée bas : le solde, au-dessus, reste dégagé */
  inset: 60px 0 0;
  display: flex;
  flex-direction: column;
  z-index: -1;
  pointer-events: none;
  user-select: none;
}

.points-track__plot {
  position: relative;
  flex: 1;
  min-height: 0;
}

/* Les traits s'estompent aux deux bords ; les libellés, eux, restent entiers */
.points-track__svg {
  position: absolute;
  inset: 0;
  display: block;
  width: 100%;
  height: 100%;
  mask-image: linear-gradient(to right, transparent, #000 14%, #000 86%, transparent);
}

.points-track__months {
  position: relative;
  height: 16px;
}

.points-track__month {
  position: absolute;
  top: 0;
  transform: translateX(-50%);
  font-size: 0.6875rem;
  line-height: 16px;
  white-space: nowrap;
  color: rgba(var(--v-theme-onSurface), 0.6);
}

/* Le repère du début du mois */
.points-track__month::before {
  content: '';
  position: absolute;
  left: 50%;
  bottom: 100%;
  width: 1px;
  height: 4px;
  background: rgba(var(--v-theme-onSurface), 0.35);
}

.points-track__zero {
  stroke: rgba(var(--v-theme-onSurface), 0.4);
  stroke-width: 1;
  stroke-dasharray: 2 3;
}

.points-track__demand {
  position: absolute;
  display: grid;
  place-items: center;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  transform: translate(-50%, -50%);
  background: rgb(var(--v-theme-primary));
  color: rgb(var(--v-theme-onPrimary));
}

/* À venir : en creux, comme son trait en tirets */
.points-track__demand--pending {
  border: 1px dashed rgb(var(--v-theme-primary));
  background: rgb(var(--v-theme-background));
  color: rgb(var(--v-theme-primary));
}

/* Le dessin est étiré à la zone : les traits gardent leur épaisseur */
.points-track__svg * {
  vector-effect: non-scaling-stroke;
}

.points-track__shade {
  stop-color: rgb(var(--v-theme-primary));
}

.points-track__past,
.points-track__future {
  fill: none;
  stroke: rgba(var(--v-theme-primary), 0.45);
  stroke-width: 2;
  stroke-linejoin: round;
}

.points-track__future {
  stroke-dasharray: 5 5;
}

.points-track__min {
  stroke: rgb(var(--track-min));
  stroke-width: 1.5;
}

.points-track__now {
  position: absolute;
  transform: translate(-50%, -50%);
}

.points-track__label {
  position: absolute;
  transform: translateY(-100%);
  font-size: 0.6875rem;
  line-height: 1.4;
  white-space: nowrap;
  color: rgba(var(--v-theme-onSurface), 0.7);
}

.points-track__label--zero {
  left: 2px;
}

.points-track__label--min {
  left: 2px;
  color: rgb(var(--track-min));
}

/* Sous son palier : l’icône de la dernière demande est sur le palier, au même endroit */
.points-track__label--estimate {
  right: 0;
  transform: translateY(9px);
}
</style>
