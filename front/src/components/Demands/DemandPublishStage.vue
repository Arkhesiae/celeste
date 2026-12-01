<template>
  <!-- La publication d'une demande, à la place du formulaire : pendant l'envoi, un écran radar (`RadarBurst`) émet et des formes (`ShapeBurst`)
       jaillissent en boucle ; puis le résultat, une fois l'animation finie ET le serveur répondu. Les boutons sont dans le pied de la fenêtre
       (voir `DemandForm.vue`). -->
  <div class="publish-stage d-flex flex-column align-center text-center">
    <div class="publish-stage__art">
      <ShapeBurst
        v-if="phase === 'publishing'"
        trigger="continuous"
        :count="18"
        :distance="110"
        :size="44"
        :outlined="false"
        :duration="1800"
        :spin="240"
        easing="cubic-bezier(0.2, 0.6, 0.4, 1)"
      >
        <RadarBurst
          trigger="continuous"
          :rings="4"
          :spacing="24"
          :tones="['primary', 'secondary']"
          :opacity="0.7"
          :appear="220"
          :hold="260"
          :vanish="420"
          :stagger="170"
        >
          <div class="publish-stage__badge publish-stage__badge--sending">
            <v-icon icon="mdi-send" size="40" aria-hidden="true" />
          </div>
        </RadarBurst>
      </ShapeBurst>

      <div v-else class="publish-stage__badge publish-stage__badge--result" :class="`publish-stage__badge--${phase}`">
        <v-icon :icon="phase === 'published' ? 'mdi-check' : 'mdi-alert-outline'" size="48" aria-hidden="true" />
      </div>
    </div>

    <!-- Annoncé aux lecteurs d'écran à chaque changement -->
    <div role="status" aria-live="polite">
      <h2 class="text-title-large font-weight-bold mb-1">{{ title }}</h2>
      <p class="text-body-medium text-medium-emphasis ma-0">{{ text }}</p>
    </div>
  </div>
</template>

<script setup>
const props = defineProps({
  phase: {
    type: String,
    required: true,
    validator: (value) => ['publishing', 'published', 'failed'].includes(value),
  },
  // Voir `summary` dans `DemandForm.vue`
  summary: { type: Object, required: true },
  // Le message du serveur quand la publication échoue
  error: { type: String, default: '' },
});

const TITLES = {
  publishing: 'Publication en cours…',
  published: 'Demande publiée !',
  failed: 'La demande n’a pas été publiée',
};

const title = computed(() => TITLES[props.phase]);

const text = computed(() => {
  if (props.phase === 'failed') return props.error || 'Une erreur est survenue.';
  return `${props.summary.typeLabel} · ${props.summary.shiftName} · ${props.summary.dateLabel}`;
});
</script>

<style scoped>
/* La scène coupe ce qui dépasse : les cercles et les formes ne font pas défiler la fenêtre, même sur un petit écran */
.publish-stage__art {
  display: flex;
  align-items: center;
  justify-content: center;
  align-self: stretch;
  height: 340px;
  overflow: hidden;
}

.publish-stage__badge {
  display: grid;
  place-items: center;
  width: 96px;
  height: 96px;
  border-radius: 50%;
  background: rgb(var(--v-theme-primary));
  color: rgb(var(--v-theme-onPrimary));
}

.publish-stage__badge--sending {
  animation: publish-pulse 0.9s ease-in-out infinite alternate;
}

.publish-stage__badge--result {
  animation: publish-pop 0.5s cubic-bezier(0.34, 1.4, 0.64, 1) both;
}

.publish-stage__badge--failed {
  background: rgb(var(--v-theme-error));
  color: rgb(var(--v-theme-onError));
}

@keyframes publish-pulse {
  from {
    transform: scale(0.94);
  }
  to {
    transform: scale(1.04);
  }
}

@keyframes publish-pop {
  from {
    transform: scale(0.3);
    opacity: 0;
  }
  to {
    transform: scale(1);
    opacity: 1;
  }
}

@media (prefers-reduced-motion: reduce) {
  .publish-stage__badge--sending,
  .publish-stage__badge--result {
    animation: none;
  }
}
</style>
