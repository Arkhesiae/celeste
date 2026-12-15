<template>
  <v-dialog
    v-model="modelValue"
    :transition="smAndDown ? 'slide-x-reverse-transition' : 'scale-transition'"
    :fullscreen="smAndDown"
    :max-width="maxWidth"
    :persistent="persistent"
    :retain-focus="retainFocus"
    scrollable
    @after-enter="handleAfterEnter"
    @after-leave="handleAfterLeave"
  >
    <!-- En plein écran, le bas de la fenêtre laisse la place de la zone de sécurité de l'appareil -->
    <v-card
      :class="smAndDown ? '' : 'rounded-xxl'"
      :style="smAndDown ? { paddingBottom: 'calc(var(--safe-area-bottom, 0px) + 16px) !important' } : undefined"
      class="pt-0 pb-4 px-0 overflow-y-hidden"
    >
      <!-- Header -->
      <div
        ref="headerRef"
        :style="{
          paddingTop: 'calc(var(--safe-area-top, 0px) + 8px) !important',
          paddingLeft: smAndDown ? '4px !important' : '24px !important',
        }"
        :class="[
          'pb-2 pr-2 d-flex align-center justify-space-between pa-0 ma-0 transition-all',
          isScrolled ? 'bg-surfaceContainerHigh' : '',
        ]"
      >
        <div class="d-flex align-center justify-space-between flex-grow-1">
          <div class="d-flex align-center">
            <v-btn
              v-if="smAndDown && showCloseButton"
              icon="mdi-arrow-left"
              aria-label="Retour"
              variant="text"
              class="mr-1"
              @click="handleClose"
            />
            <h2 :class="smAndDown ? 'text-body-large' : 'text-title-large'" class="font-weight-medium ma-0">
              {{ title }}
            </h2>
          </div>

          <v-btn
            v-if="!smAndDown && showCloseButton"
            icon="mdi-close"
            aria-label="Fermer"
            variant="text"
            @click="handleClose"
          />
        </div>

        <div v-if="smAndDown" class="d-flex align-center ga-2">
          <slot name="actions" />
        </div>
      </div>

      <!-- Content -->
      <v-card-text ref="contentRef" class="px-6 pb-0 ma-0 overflow-y-auto flex-column d-flex justify-space-between">
        <div ref="sentinel" class="flex-grow-0 flex-shrink-0" />
        <div class="flex-grow-1 flex-shrink-0">
          <slot name="content" />
        </div>
      </v-card-text>

      <!-- Actions fixes en bas de la fenêtre (Material 3) : hors de la zone qui défile.
           v-card-actions dans un v-dialog : les boutons du slot prennent la taille et le style par défaut (plugins/vuetify.js) -->
      <v-card-actions
        v-if="$slots.footer"
        class="generic-dialog__footer justify-space-between px-6 pt-4 pb-0 ma-0 flex-grow-0 flex-shrink-0"
      >
        <slot name="footer" />
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
import { useDisplay } from 'vuetify';

const modelValue = defineModel<boolean>({ default: false });

withDefaults(
  defineProps<{
    title: string;
    maxWidth?: string | number;
    persistent?: boolean;
    showCloseButton?: boolean;
    /** Garde le focus clavier dans la fenêtre */
    retainFocus?: boolean;
  }>(),
  {
    maxWidth: '600px',
    persistent: false,
    showCloseButton: true,
    retainFocus: false,
  },
);

const emit = defineEmits<{
  close: [];
}>();

const { smAndDown } = useDisplay();

const isScrolled = ref(false);
const sentinel = ref<HTMLElement | null>(null);
const headerRef = ref<HTMLElement | null>(null);
const contentRef = ref<HTMLElement | null>(null);

let observer: IntersectionObserver | null = null;

const handleClose = (): void => {
  emit('close');
  modelValue.value = false;
};

const handleAfterEnter = (): void => {
  if (sentinel.value) {
    observer?.observe(sentinel.value);
  }
};

const handleAfterLeave = (): void => {
  if (sentinel.value) {
    observer?.unobserve(sentinel.value);
  }
};

/** Pour une fenêtre à étapes : chaque étape s'ouvre en haut, quel que soit le défilement de la précédente */
defineExpose({
  scrollToTop: (): void => {
    const area = (contentRef.value as unknown as { $el?: HTMLElement } | null)?.$el;
    if (area) area.scrollTop = 0;
  },
});

onMounted(() => {
  observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        isScrolled.value = !entry.isIntersecting;
      });
    },
    { root: contentRef.value, threshold: [0.0, 1.0] },
  );
});

onUnmounted(() => {
  observer?.disconnect();
});
</script>

<style scoped>
.transition-all {
  transition: background-color 0.3s ease, border-color 0.3s ease, box-shadow 0.3s ease, color 0.3s ease, opacity 0.3s ease, transform 0.3s ease;
}

/* Un conteneur posé dans le slot (div d-flex...) occupe toute la largeur de la rangée d'actions */
.generic-dialog__footer > div {
  flex: 1 1 auto;
}

.rounded-xxl {
  border-radius: 28px !important;
}
</style>
