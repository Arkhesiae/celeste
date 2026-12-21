<script setup>
// Le logo du site (source : assets/LOGO2.svg). La corne et le socle gardent les dégradés du fichier ; le corps, blanc dans le fichier,
// prend la couleur du texte du thème pour rester lisible en clair comme en sombre. Un parent peut les remplacer par `--logo-accent`
// (corne et socle, sans dégradé) et `--logo-ink` (corps). Le cadre suit les bords du dessin, poussé à droite comme l'ancien pour paraître centré.
// Les dégradés ont un id propre à chaque instance (plusieurs logos par page).
// Couleurs par props, chacune un nom de couleur du thème (`primary`, `onSurface`...) ou une couleur CSS (`#fff`, `currentColor`...) :
// `horn` (la corne), `arrows` (les deux flèches du corps), `base` (le socle, son reflet compris). Une prop vide garde le rendu par défaut
// (dégradé, ou couleur du texte pour les flèches), que `--logo-accent` / `--logo-ink` peuvent encore remplacer.
import { useTheme } from 'vuetify';

const props = defineProps({
  horn: { type: String, default: null },
  arrows: { type: String, default: null },
  base: { type: String, default: null },
});

const theme = useTheme();
const id = useId();

const resolve = (color) => (color in theme.current.value.colors ? `rgb(var(--v-theme-${color}))` : color);
const accent = (color, gradient) => ({ fill: color ? resolve(color) : `var(--logo-accent, url(#${id}-${gradient}))` });

const hornStyle = computed(() => accent(props.horn, 'horn'));
const baseStyle = computed(() => accent(props.base, 'base'));
// Le reflet du socle prend la couleur du socle quand elle est donnée : posé dessus, il ne se voit plus
const sheenStyle = computed(() => accent(props.base, 'sheen'));
const arrowsStyle = computed(() => (props.arrows ? { fill: resolve(props.arrows) } : null));
</script>

<template>
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="170 0 530 818" width="30" height="30" aria-hidden="true">
    <defs>
      <linearGradient
        :id="`${id}-horn`"
        x1="553.96"
        y1="-482.43"
        x2="256.04"
        y2="662.51"
        gradientUnits="userSpaceOnUse"
      >
        <stop offset=".21" stop-color="#aec0eb" />
        <stop offset=".8" stop-color="#4f3ef6" />
      </linearGradient>
      <linearGradient :id="`${id}-base`" x1="519.43" y1="906.22" x2="322.3" y2="463.75" gradientUnits="userSpaceOnUse">
        <stop offset=".16" stop-color="#aec0eb" />
        <stop offset=".97" stop-color="#4f3ef6" />
      </linearGradient>
      <linearGradient
        :id="`${id}-sheen`"
        x1="550.49"
        y1="628.64"
        x2="281.99"
        y2="766.55"
        gradientUnits="userSpaceOnUse"
      >
        <stop offset=".2" stop-color="#4667fa" stop-opacity="0" />
        <stop offset="1" stop-color="#64e2ff" />
      </linearGradient>
    </defs>
    <path
      :style="hornStyle"
      d="M421.23,126.75l-44.91,21.37c-1.59.8-3.5-.52-4.36-3l-4.55-13.61c-6.16-18.45,9.71-75.77,25.33-108.81,5.76-12.38,20.57-10.57,25.12,3.04l16.19,48.71c7.4,22.05,1.58,45.36-12.83,52.3Z"
    />
    <path
      class="logo__ink"
      :style="arrowsStyle"
      d="M466.61,221.86c-24.1,10.64-93.36,42.88-93.36,42.88-24.6,11.68-34.4,24.89-39.99,54.55-1.78,8.79-2.24,6.63-10.1,6.62-34.53-.04-94.35-14.37-124.3-21.15-6.08-1.38-9.32-8.02-6.64-13.65,16.71-35.11,55.66-79.19,99.82-106.47q6.46-3.99,13.07,2.62c22.4,22.44,42.46,18.25,63.09,10.09,18.51-7.32,81.82-27.35,107.76-52.53,19.01-18.46,13.86-32.58,4.81-64.95-1-3.59,3.6-5.96,5.93-3.05,73.27,91.92,16.33,128.96-20.09,145.04Z"
    />
    <path
      class="logo__ink"
      :style="arrowsStyle"
      d="M692.67,294.95c-14.28,33.93-57.26,112.67-106.51,158.45-14.29,13.28-10.42,11.35-20.93,5.15-33.04-19.47-52.93-17.57-96.43,2.74,0,0-77.22,36.43-126.85,62.24-91.87,47.77-113.92,120.92-107.24,185.85,1.83,17.76,8.8,32.51,13.22,39.29,1.62,2.48,1.64,5.8-.24,8.09-8.74,10.6-38.42-23.15-46.69-49.38-20.22-64.13-14.4-126.97,53.89-206.47,21.63-25.18,63.43-55.03,108.62-77.5,25.71-12.78,80.89-39.99,80.89-39.99,20.71-9.86,49.21-37.57,48.32-62.04-1.57-43.07-2.53-37.26,24.99-40.78,58.95-7.53,147.53,2.23,173.35,11.03,2.45.8,2.59.95,1.61,3.32Z"
    />
    <path
      :style="baseStyle"
      d="M563.44,709.11c-.95,7.58-2.46,15-4.53,22.15-6.74,23.52-19.26,44.25-36.38,58.8-10.08,8.55-22.94,13.15-36.16,13.17l-160.21.14c-9.18.56-19.96-11.95-23.14-21.47l-5.93-17.8c-13.62-41.12-11.16-84.99,3.79-120.8.29-.68.54-1.31.83-1.96,8.66-20.01,21.29-37.37,37.17-50.16l.16-.16c6.41-5.14,13.35-9.54,20.8-13.06l10.58-5.05s.07-.02.11-.05l1.78-.86,115.71-55.08c9.74-4.62,21,1.49,25.13,13.78l13.67,41.16c7.51,22.44,39.4,115.3,36.63,137.25Z"
    />
    <path
      :style="sheenStyle"
      opacity=".47"
      d="M558.91,731.26c-6.74,23.52-19.26,44.25-36.38,58.8-10.08,8.55-22.94,13.15-36.16,13.17l-160.21.14c-9.18.56-19.96-11.95-23.14-21.47l-5.93-17.8c-13.62-41.12-11.16-84.99,3.79-120.8.29-.68.54-1.31.83-1.96,8.66-20.01,21.29-37.37,37.17-50.16l.16-.16c6.41-5.14,13.35-9.54,20.8-13.06l10.58-5.05s.07-.02.11-.05l1.78-.86,186.59,159.26Z"
    />
  </svg>
</template>

<style scoped>
.logo__ink {
  /* Pas le noir (ou blanc) pur du texte : un peu de primary dedans l'accorde au thème, surtout en clair où le noir est trop dur */
  fill: var(--logo-ink, color-mix(in srgb, rgb(var(--v-theme-onBackground)) 62%, rgb(var(--v-theme-primary))));
}
</style>
