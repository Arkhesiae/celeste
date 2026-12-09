<template>
  <v-app-bar-title style="margin-left: 10px" class="d-flex align-center" @click="$emit('title-click')">
    <div class="d-flex align-center">
      <v-btn
        flat
        size="small"
        icon
        :color="isDev ? 'error' : 'primary'"
        :active="isHomepage || isDashboard"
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
import { useDisplay } from 'vuetify';
import { useAuthStore } from '@/stores/authStore.js';

// Constants
const APP_TITLE = 'Céleste';

const isDev = ref(import.meta.env.DEV);
// Reactive data
const currentDate = ref('');
const { smAndDown } = useDisplay();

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

// Methods
const updateDate = () => {
  const now = new Date();
  currentDate.value = now.toLocaleDateString('fr-FR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
};

// Lifecycle
onMounted(() => {
  updateDate();
});
</script>
<style scoped>
.celeste-logo {
  width: 30px;
  height: 30px;

  margin-right: 5px;
}

.version-text {
  font-weight: 600 !important;
  font-size: 0.5rem !important;
}
</style>
