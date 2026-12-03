<template>
  <v-card elevation="0" class="hero-card pa-6 d-flex flex-column justify-space-between ga-4">
    <!-- L'écran radar du tableau de bord dans le coin de la carte : ses formes oscillent et palpitent en continu -->
    <ArtRadarField class="art art--corner hero-card__radar" :tones="RADAR_TONES" :seed="7" />

    <span class="text-body-small text-uppercase opacity-80 position-relative">{{ label }}</span>

    <div class="position-relative">
      <div class="hero-card__value font-weight-black">{{ totals.replacements }}</div>
      <div class="text-body-medium">
        et {{ totals.swaps }} permutation{{ totals.swaps > 1 ? 's' : '' }} réussie{{ totals.swaps > 1 ? 's' : '' }}
      </div>
    </div>

    <!-- Par défaut : ce que l'utilisateur a fait dans le centre ; le profil met sa propre ligne -->
    <div class="d-flex align-center ga-2 text-body-small position-relative">
      <v-icon icon="mdi-account" size="16" aria-hidden="true" />
      <slot name="footer">
        <span
          >Vous : {{ mine.replacements }} remplacement{{ mine.replacements > 1 ? 's' : '' }} ·
          {{ mine.swaps }} permutation{{ mine.swaps > 1 ? 's' : '' }}</span
        >
      </slot>
    </div>
  </v-card>
</template>

<script setup>
defineProps({
  totals: { type: Object, required: true },
  // Sans le pied par défaut (slot `footer`), `mine` n'est pas lu
  mine: { type: Object, default: () => ({ replacements: 0, swaps: 0 }) },
  label: { type: String, default: 'Remplacements réalisés' },
});

// Sur le fond primaire, seules les formes de la couleur « sur primaire » ressortent
const RADAR_TONES = ['onPrimary'];
</script>

<style scoped>
.hero-card {
  min-height: 200px;
  background: rgb(var(--v-theme-primary));
  color: rgb(var(--v-theme-onPrimary));
}

.hero-card__radar {
  top: 0;
  right: 0;
  width: 220px;
  height: 220px;
  color: rgb(var(--v-theme-onPrimary));
  opacity: 0.3;
}

.hero-card__value {
  font-size: 4rem;
  line-height: 1;
}
</style>
