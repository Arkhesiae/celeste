<template>
  <v-card elevation="0" class="pa-4" color="surfaceContainer">
    <div class="d-flex flex-column mb-3">
      <span class="text-title-small text-primary">Carte en points</span>
      <span class="text-title-medium font-weight-medium">La France, point par point</span>
    </div>

    <!-- Première rangée : la carte -->
    <div class="mb-2">
      <v-chip
        role="switch"
        :aria-checked="mapOn"
        :color="mapOn ? 'primary' : undefined"
        :variant="mapOn ? 'flat' : 'tonal'"
        rounded="pill"
        class="font-weight-medium"
        :prepend-icon="mapOn ? 'mdi-check' : 'mdi-map-outline'"
        @click="toggleMap"
      >
        Carte de France
      </v-chip>
    </div>

    <!-- Les points remplissent la zone ; la marge est celle de la carte -->
    <div ref="frame" class="dm-frame">
      <canvas ref="canvas" class="dm-canvas" role="img" :aria-label="summary" />
    </div>

    <!-- Seconde rangée : les villes (un point de la carte chacune) -->
    <v-chip-group v-model="cityValue" :disabled="!mapOn" class="mt-2" aria-label="Villes">
      <v-chip
        v-for="item in FRANCE_CITIES"
        :key="item.value"
        :value="item.value"
        filter
        variant="tonal"
        rounded="pill"
        class="font-weight-medium"
      >
        {{ item.label }}
      </v-chip>
    </v-chip-group>

    <div class="text-body-small text-medium-emphasis mt-1" aria-live="polite">{{ summary }}</div>
  </v-card>
</template>

<script setup>
import { useTheme } from 'vuetify';
import { FRANCE_BOUNDS, FRANCE_OUTLINE_PATH, projectFrance } from '@/assets/map/franceOutline.js';
import { FRANCE_CITIES } from '@/data/franceCities.js';
import { SHAPE_KINDS } from '@/utils/artShapes.js';
import { PROFILE_POINTS, getShapeProfiles } from '@/utils/shapeProfiles.js';

/*
 * Grille de points en canvas : les points d'une carte de France (le contour de `assets/map/franceOutline.js`, le même que
 * la page d'accueil) grossissent et prennent, en se transformant, les formes du projet (`utils/artShapes.js`, via leurs
 * profils polaires `utils/shapeProfiles.js`). Choisir une ville dans la carte agrandit son point et fait changer de forme
 * tous les autres ; une ville hors du contour ne change rien d'autre que le message.
 *
 * Coût : un seul canvas, pas un élément par point ; on ne redessine que pendant une transition (requestAnimationFrame),
 * jamais au repos, et pas du tout quand la carte est hors de l'écran. Sous `prefers-reduced-motion` l'état final est
 * posé d'un coup. Les couleurs viennent des variables du thème (neutre = un peu de primary fondu dans surfaceContainer, la couleur de la carte, accents = primary et secondary).
 */
const props = defineProps({
  /** Écart entre deux points, en px : plus il est petit, plus la grille est dense */
  spacing: { type: Number, default: 16 },
  /** D'où l'apparition de la carte se propage : du centre du composant, ou au hasard */
  /** Variation aléatoire de la taille finale d'un point de la carte, en part de sa taille (0 = tous égaux) */
  sizeJitter: { type: Number, default: 0.3 },
  reveal: { type: String, default: 'center', validator: (value) => ['center', 'random'].includes(value) },
});

const SPREAD_MS = 700; // étalement des départs des points
const DELAY_JITTER_MS = 180; // retard aléatoire de plus, propre à chaque point, qui casse l'effet de vague trop régulier
const DURATION_MS = 600; // durée de la transformation d'un point
const IDLE_SCALE = 0.3; // diamètre d'un point au repos, en part de l'écart
const MAP_SCALE = 0.7; // diamètre d'un point de la carte
const SELECTED_SCALE = 1.7; // diamètre du point de la ville choisie
const ACCENT_CHANCE = { primary: 0.08, secondary: 0.06 }; // part des points de la carte colorés
const OUTLINE_CHANCE = 0.35; // part des points de la carte dessinés en contour
const OUTLINE_WIDTH = 1.2; // épaisseur du contour, en px
const TOTAL_MS = SPREAD_MS + DELAY_JITTER_MS + DURATION_MS; // durée d'une transition complète
const DIM_OTHERS = 0.3; // opacité retirée aux autres points quand une ville est choisie
const MAX_PIXEL_RATIO = 2;

// Couleurs d'un point : indice dans COLORS (opacité de la teinte)
const COLORS = [
  { name: 'primary', mix: 14, alpha: 1 }, // 0 repos : un peu de primary fondu dans la surface
  { name: 'primary', mix: 38, alpha: 1 }, // 1 carte
  { name: 'primary', alpha: 0.9 }, // 2 accent
  { name: 'secondary', alpha: 0.95 }, // 3 accent
  { name: 'primary', alpha: 1 }, // 4 ville choisie
];

// Ordre des passes de dessin : la ville choisie (style 4) en dernier, donc au-dessus de tous les autres points
const PAINT_ORDER = Array.from({ length: COLORS.length * 2 }, (_, c) => c).sort((a, b) => (a === 4) - (b === 4));

const frame = ref(null);
const canvas = ref(null);
const mapOn = ref(false);
const cityValue = ref(null);
const theme = useTheme();

const city = computed(() => FRANCE_CITIES.find((item) => item.value === cityValue.value) ?? null);
const selectedInside = ref(true);
const summary = computed(() => {
  if (!mapOn.value) return 'Activez la carte pour voir la France apparaître.';
  if (!city.value) return 'Choisissez une ville pour la repérer sur la carte.';
  return selectedInside.value
    ? `${city.value.label} : ${city.value.lat.toFixed(2)}° N, ${city.value.lon.toFixed(2)}° E.`
    : `${city.value.label} est hors de la carte.`;
});

// État du canvas : pas réactif (c'est du dessin, pas de l'interface)
const M = PROFILE_POINTS;
const COS = Float32Array.from({ length: M }, (_, k) => Math.cos((k * 2 * Math.PI) / M));
const SIN = Float32Array.from({ length: M }, (_, k) => Math.sin((k * 2 * Math.PI) / M));
const KINDS = SHAPE_KINDS;
let ctx = null;
const probe = document.createElement('canvas').getContext('2d'); // sert seulement à tester « ce point est-il dans le contour ? »
let width = 0;
let height = 0;
let count = 0;
let cols = 0;
let rows = 0;
let origin = { x: 0, y: 0 };
let toProfile, finished, buckets, bucketSizes, restAtEnd, isStatic;
let layer = null; // les points au repos qui le restent, dessinés une fois pour toute la transition
let layerValid = false;
let pixelRatio = 1;
let xs, ys, inMap, accent, kindOf, sizeFactor, outlined, selectedIndex;
let cur, from, curScale, fromScale, toScale, curColor, fromColor, toColor, toKind, delay;
let mapPath = null;
let mapMatrix = null; // viewBox du contour -> px du canvas
let dimFrom = 0;
let dimTo = 0;
let dim = 0; // 0 = rien d'estompé, 1 = les autres points le sont de DIM_OTHERS
let startAt = 0;
let endAt = 0;
let raf = 0;
let visible = true;
let colors = null;
let observers = [];

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const easeOutCubic = (t) => 1 - (1 - t) ** 3;
const easeOutBack = (t) => 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2; // dépasse un peu, puis se pose

const readColors = () => {
  const style = getComputedStyle(canvas.value);
  colors = COLORS.map(({ name, alpha, mix }) => {
    const tone = (key) => style.getPropertyValue(`--v-theme-${key}`).trim();
    // Neutre : `mix` % de primary dans la couleur de la carte (surfaceContainer), délavé et accordé au thème
    if (mix) return `color-mix(in srgb, rgb(${tone(name)}) ${mix}%, rgb(${tone('surfaceContainer')}))`;
    return `rgba(${tone(name)}, ${alpha})`;
  });
};

/** Pose la grille (taille du canvas, points, contour échantillonné) ; les points sont mis directement à leur état final */
const layout = () => {
  const box = frame.value.getBoundingClientRect();
  if (!box.width || !box.height) return;
  width = box.width;
  height = box.height;
  const ratio = (pixelRatio = Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO));
  canvas.value.width = Math.round(width * ratio);
  canvas.value.height = Math.round(height * ratio);
  ctx = canvas.value.getContext('2d');
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);

  cols = Math.max(1, Math.floor(width / props.spacing));
  rows = Math.max(1, Math.floor(height / props.spacing));
  count = cols * rows;
  origin = { x: (width - (cols - 1) * props.spacing) / 2, y: (height - (rows - 1) * props.spacing) / 2 };

  // Le contour, ajusté au canvas (proportions gardées, centré), transformé une fois : chaque point est testé contre lui
  const scale = Math.min(width / FRANCE_BOUNDS.width, height / FRANCE_BOUNDS.height);
  mapMatrix = new DOMMatrix([
    scale,
    0,
    0,
    scale,
    (width - FRANCE_BOUNDS.width * scale) / 2 - FRANCE_BOUNDS.x * scale,
    (height - FRANCE_BOUNDS.height * scale) / 2 - FRANCE_BOUNDS.y * scale,
  ]);
  mapPath = new Path2D();
  mapPath.addPath(new Path2D(FRANCE_OUTLINE_PATH), mapMatrix);

  xs = new Float32Array(count);
  ys = new Float32Array(count);
  inMap = new Uint8Array(count);
  accent = new Uint8Array(count);
  kindOf = new Uint8Array(count);
  sizeFactor = new Float32Array(count);
  outlined = new Uint8Array(count);
  toKind = new Uint8Array(count);
  cur = new Float32Array(count * M);
  from = new Float32Array(count * M);
  curScale = new Float32Array(count);
  fromScale = new Float32Array(count);
  toScale = new Float32Array(count);
  curColor = new Uint8Array(count);
  fromColor = new Uint8Array(count);
  toColor = new Uint8Array(count);
  delay = new Float32Array(count);
  toProfile = new Array(count);
  finished = new Uint8Array(count);
  restAtEnd = new Uint8Array(count);
  isStatic = new Uint8Array(count);
  buckets = Array.from({ length: COLORS.length * 2 }, () => new Int32Array(count));
  bucketSizes = new Int32Array(COLORS.length * 2);

  for (let i = 0; i < count; i++) {
    xs[i] = origin.x + (i % cols) * props.spacing;
    ys[i] = origin.y + Math.floor(i / cols) * props.spacing;
    inMap[i] = probe.isPointInPath(mapPath, xs[i], ys[i]) ? 1 : 0;
    const draw = Math.random();
    accent[i] = draw < ACCENT_CHANCE.primary ? 2 : draw < ACCENT_CHANCE.primary + ACCENT_CHANCE.secondary ? 3 : 1;
    kindOf[i] = Math.floor(Math.random() * KINDS.length);
    sizeFactor[i] = 1 + (Math.random() * 2 - 1) * props.sizeJitter;
    outlined[i] = Math.random() < OUTLINE_CHANCE ? 1 : 0;
  }
  locateCity();
  retarget({ animate: false });
};

/** Le point de la grille qui porte la ville choisie, s'il y en a un sur la carte */
const locateCity = () => {
  selectedIndex = -1;
  selectedInside.value = true;
  if (!city.value || !mapPath) return;
  const point = projectFrance(city.value);
  const x = point.x * mapMatrix.a + mapMatrix.e;
  const y = point.y * mapMatrix.d + mapMatrix.f;
  if (probe.isPointInPath(mapPath, x, y)) {
    let best = Infinity;
    for (let i = 0; i < count; i++) {
      if (!inMap[i]) continue;
      const distance = (xs[i] - x) ** 2 + (ys[i] - y) ** 2;
      if (distance < best) {
        best = distance;
        selectedIndex = i;
      }
    }
  }
  selectedInside.value = selectedIndex >= 0;
};

/**
 * Fixe l'état visé de chaque point selon la carte (affichée ou non) et la ville, puis lance la transformation depuis
 * l'état courant. `from` : d'où part l'étalement des départs (le centre, un point au hasard, ou la ville).
 */
const retarget = ({ animate = true, reroll = false, spread = props.reveal } = {}) => {
  const profiles = getShapeProfiles();
  const source =
    spread === 'city' && selectedIndex >= 0
      ? { x: xs[selectedIndex], y: ys[selectedIndex] }
      : { x: width / 2, y: height / 2 };
  const farthest = Math.hypot(width, height) / 2 || 1;
  const quick = !animate || reducedMotion();
  for (let i = 0; i < count; i++) {
    const shown = mapOn.value && inMap[i];
    if (reroll && shown) outlined[i] = Math.random() < OUTLINE_CHANCE ? 1 : 0;
    if (reroll && shown) sizeFactor[i] = 1 + (Math.random() * 2 - 1) * props.sizeJitter;
    if (reroll && shown) kindOf[i] = (kindOf[i] + 1 + Math.floor(Math.random() * (KINDS.length - 1))) % KINDS.length;
    const selected = i === selectedIndex;
    toKind[i] = shown && !selected ? kindOf[i] : 0; // la ville est un rond : elle se repère
    toProfile[i] = profiles[KINDS[toKind[i]]];
    // Au repos avant et après : le point ne bouge pas pendant cette transition (il est dans `layer`)
    const toRest = !shown;
    isStatic[i] = !quick && finished[i] && restAtEnd[i] && toRest ? 1 : 0;
    restAtEnd[i] = toRest ? 1 : 0;
    finished[i] = isStatic[i] || quick ? 1 : 0;
    toScale[i] = shown ? (selected ? SELECTED_SCALE : MAP_SCALE * sizeFactor[i]) : IDLE_SCALE;
    // Style = couleur, plus COLORS.length pour la variante en contour (la ville choisie reste pleine)
    toColor[i] = !shown ? 0 : selected ? 4 : accent[i] + (outlined[i] ? COLORS.length : 0);
    from.set(cur.subarray(i * M, (i + 1) * M), i * M);
    fromScale[i] = curScale[i];
    fromColor[i] = curColor[i];
    delay[i] =
      spread === 'random'
        ? Math.random() * SPREAD_MS
        : (Math.hypot(xs[i] - source.x, ys[i] - source.y) / farthest) * SPREAD_MS;
    delay[i] += Math.random() * DELAY_JITTER_MS;
    if (quick) {
      cur.set(toProfile[i], i * M);
      curScale[i] = toScale[i];
      curColor[i] = toColor[i];
    }
  }
  if (!quick) buildLayer();
  layerValid = !quick;
  dimFrom = dim;
  dimTo = mapOn.value && selectedIndex >= 0 ? 1 : 0;
  if (quick) dim = dimTo;
  startAt = performance.now();
  endAt = quick ? startAt : startAt + TOTAL_MS;
  if (quick) paint();
  else schedule();
};

/** Trace le point `i` (rayon `radius`) ; sous 4 px un point sur deux suffit à l'œil */
const tracePolygon = (target, i, radius) => {
  const step = radius < 4 ? 2 : 1;
  const base = i * M;
  target.moveTo(xs[i] + cur[base] * radius, ys[i]);
  for (let k = step; k < M; k += step)
    target.lineTo(xs[i] + COS[k] * cur[base + k] * radius, ys[i] + SIN[k] * cur[base + k] * radius);
  target.closePath();
};

/** Les points qui restent au repos pendant toute la transition (la grande majorité) sont dessinés ici une fois, puis recopiés à chaque image */
const buildLayer = () => {
  layer ??= document.createElement('canvas');
  layer.width = canvas.value.width;
  layer.height = canvas.value.height;
  const target = layer.getContext('2d');
  target.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
  if (!colors) readColors();
  target.beginPath();
  for (let i = 0; i < count; i++) if (isStatic[i]) tracePolygon(target, i, (curScale[i] * props.spacing) / 2);
  target.fillStyle = colors[0];
  target.fill();
};

const schedule = () => {
  if (!raf && visible) raf = requestAnimationFrame(frameStep);
};

const frameStep = (now) => {
  raf = 0;
  const elapsed = now - startAt;
  for (let i = 0; i < count; i++) {
    // Un point n'est calculé que pendant sa propre transformation : avant, il est à son état de départ ; après, il est posé une fois
    if (finished[i]) continue;
    const t = (elapsed - delay[i]) / DURATION_MS;
    if (t <= 0) continue;
    const base = i * M;
    const target = toProfile[i];
    if (t >= 1) {
      cur.set(target, base);
      curScale[i] = toScale[i];
      curColor[i] = toColor[i];
      finished[i] = 1;
      continue;
    }
    const e = easeOutCubic(t);
    for (let k = 0; k < M; k++) cur[base + k] = from[base + k] + (target[k] - from[base + k]) * e;
    curScale[i] = fromScale[i] + (toScale[i] - fromScale[i]) * easeOutBack(t);
    curColor[i] = t < 0.5 ? fromColor[i] : toColor[i];
  }
  dim = dimFrom + (dimTo - dimFrom) * easeOutCubic(Math.min(1, elapsed / TOTAL_MS));
  if (now >= endAt) layerValid = false; // dernière image : tout est dessiné normalement
  paint();
  if (now < endAt) schedule();
};

/** Dessin : les points sont triés par style en une passe, puis un seul tracé et un seul remplissage par style */
const paint = () => {
  if (!ctx) return;
  if (!colors) readColors();
  ctx.clearRect(0, 0, width, height);
  ctx.lineWidth = OUTLINE_WIDTH;
  if (layerValid) {
    ctx.globalAlpha = 1 - DIM_OTHERS * dim;
    ctx.drawImage(layer, 0, 0, width, height);
  }
  bucketSizes.fill(0);
  for (let i = 0; i < count; i++) {
    if (layerValid && isStatic[i]) continue;
    if ((curScale[i] * props.spacing) / 2 < 0.3) continue; // trop petit pour se voir
    const style = curColor[i];
    buckets[style][bucketSizes[style]++] = i;
  }
  for (const c of PAINT_ORDER) {
    const size = bucketSizes[c];
    if (!size) continue;
    const list = buckets[c];
    ctx.beginPath();
    for (let n = 0; n < size; n++) {
      const i = list[n];
      const radius = (curScale[i] * props.spacing) / 2;
      tracePolygon(ctx, i, radius);
    }
    ctx.globalAlpha = c === 4 ? 1 : 1 - DIM_OTHERS * dim; // la ville choisie garde son opacité
    if (c < COLORS.length) {
      ctx.fillStyle = colors[c];
      ctx.fill();
    } else {
      ctx.strokeStyle = colors[c % COLORS.length];
      ctx.stroke();
    }
  }
};

const toggleMap = () => {
  mapOn.value = !mapOn.value;
  if (!mapOn.value) cityValue.value = null;
  locateCity();
  retarget();
};

watch(cityValue, () => {
  if (!mapOn.value) return;
  locateCity();
  retarget({ reroll: true, spread: 'city' });
});

// Un changement de thème change les couleurs, pas la géométrie
watch(
  () => theme.global.name.value,
  async () => {
    await nextTick();
    colors = null;
    if (layerValid) buildLayer();
    paint();
  },
);
watch(
  () => props.spacing,
  () => frame.value && layout(),
);

onMounted(() => {
  const resize = new ResizeObserver(() => layout());
  resize.observe(frame.value);
  // Hors de l'écran, plus rien n'est calculé ; au retour, on termine la transition en cours
  const intersection = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) {
      paint();
      if (performance.now() < endAt) schedule();
    }
  });
  intersection.observe(frame.value);
  observers = [resize, intersection];
});

onBeforeUnmount(() => {
  observers.forEach((observer) => observer.disconnect());
  cancelAnimationFrame(raf);
});
</script>

<style scoped>
/* Zone de dessin : carrée comme le contour (les points couvrent toute la zone) */
.dm-frame {
  position: relative;
  width: 100%;
  aspect-ratio: 1;
  max-height: 460px;
  margin-inline: auto;
}

.dm-canvas {
  position: absolute;
  inset: 0;
  display: block;
  width: 100%;
  height: 100%;
}
</style>
