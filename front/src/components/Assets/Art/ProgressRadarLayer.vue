<template>
  <!-- Radar du coin haut-droit de la fenêtre, derrière le contenu de la page : ses anneaux et ses formes apparaissent à mesure que `progress` monte
       (pages en plusieurs étapes : création de compte, récupération de compte). Fixe, il ne défile pas, et ne gêne aucun clic. -->
  <div class="progress-radar" aria-hidden="true">
    <ArtRadarField class="art art--radar" :seed="seed" :progress="progress" />
  </div>
</template>

<script setup>
defineProps({
  /** Avancement de 0 à 1 */
  progress: { type: Number, required: true },
  /** Graine du dessin : le même à chaque ouverture */
  seed: { type: Number, default: 11 },
});
</script>

<style scoped>
.progress-radar {
  position: fixed;
  top: 0;
  right: 0;
  width: min(820px, 100vw);
  aspect-ratio: 1;
  overflow: hidden;
  pointer-events: none;
  z-index: 0;
}
</style>
