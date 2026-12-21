<template>
  <div class="d-flex justify-center align-center">
    <v-btn variant="text" class="text-body-medium nav-link" @click="$emit('navigate-contact')"> Assistance </v-btn>

    <v-btn variant="text" class="text-body-medium nav-link" @click="$emit('open-icnagenda')">
      Icnagenda
      <v-icon class="ml-3 text-medium-emphasis"> mdi-open-in-new </v-icon>
    </v-btn>

    <v-btn variant="text" class="text-body-medium nav-link" @click="$emit('open-olafatco')">
      Olafatco
      <v-icon class="ml-3 text-medium-emphasis"> mdi-open-in-new </v-icon>
    </v-btn>
  </div>

  <v-scroll-y-reverse-transition>
    <div v-if="!showButtons" class="d-flex">
      <!-- Même bouton que « Se connecter » de la page d'accueil (pages/(public)/landing.vue) -->
      <div class="d-flex mx-5">
        <ShapeBurst>
          <v-btn
            class="px-6"
            variant="flat"
            style="border-radius: 200px !important"
            height="35px"
            size="x-small"
            color="surfaceContainer"
            @click="$emit('navigate-login')"
          >
            <template #append>
              <v-icon color="primary"> mdi-arrow-right </v-icon>
            </template>
            Se connecter
          </v-btn>
        </ShapeBurst>
      </div>
    </div>
  </v-scroll-y-reverse-transition>
</template>

<script setup>
// import ThemeSwitch from './ThemeSwitch.vue';

// Props
defineProps({
  showButtons: {
    type: Boolean,
    default: false,
  },
});

// Emits
defineEmits(['navigate-contact', 'navigate-get-started', 'navigate-login', 'open-icnagenda', 'open-olafatco']);
</script>

<style scoped>
@media (hover: hover) {
  .nav-link:hover {
    color: rgba(var(--v-theme-primary), 1) !important;
    transition: color 0.3s ease;
  }
}

:deep(.nav-link.v-btn .v-btn__overlay) {
  background-color: transparent !important;
  opacity: 0 !important;
}
</style>
