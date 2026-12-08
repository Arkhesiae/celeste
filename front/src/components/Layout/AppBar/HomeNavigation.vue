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
      <div class="d-flex mx-5">
        <v-btn
          variant="flat"
          size="small"
          rounded="lg"
          color="onBackground"
          append-icon="mdi-arrow-right"
          @click="$emit('navigate-login')"
        >
          Se connecter
        </v-btn>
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
.nav-link:hover {
  color: rgba(var(--v-theme-primary), 1) !important;
  transition: color 0.3s ease;
}

:deep(.nav-link.v-btn .v-btn__overlay) {
  background-color: transparent !important;
  opacity: 0 !important;
}
</style>
