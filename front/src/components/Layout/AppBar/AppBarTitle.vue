<template>
  <v-app-bar-title style="margin-left: 10px" class="d-flex align-center" @click="$emit('title-click')">
    <div class="d-flex align-center">
      <v-btn
        flat
        size="small"
        icon
        :color="isDev ? 'error' : 'primary'"
        :active="isHomepage || isDashboard"
        aria-label="Céleste, accueil"
      >
        <v-icon>
          <Logo width="26" height="26" />
        </v-icon>
      </v-btn>

      <span v-if="isDev" class="text-label-medium version-text text-medium-emphasis ml-2">
        {{ userName }}
      </span>
    </div>
  </v-app-bar-title>
</template>

<script setup>
import { useAuthStore } from '@/stores/authStore.js';

const isDev = ref(import.meta.env.DEV);

const authStore = useAuthStore();
const userName = computed(() => authStore.userData?.name);

// Props
defineProps({
  isHomepage: {
    type: Boolean,
    default: false,
  },
  isDashboard: {
    type: Boolean,
    default: false,
  },
});

// Emits
defineEmits(['title-click']);
</script>
<style scoped>
.version-text {
  font-weight: 600 !important;
  font-size: 0.5rem !important;
}
</style>
