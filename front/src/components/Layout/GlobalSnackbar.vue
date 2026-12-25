<template>
  <v-snackbar-queue
    v-model="snackbarStore.messageQueue"
    content-class="adjustedMarginSnackbar "
    color="onBackground"
    :timeout="30000"
    rounded="lg"
    :location="smAndDown ? 'top center' : 'bottom left'"
    :height="smAndDown ? '32px' : '48px'"
  >
    <template #text="{ item }">
      <div class="d-flex align-center ga-1 rounded-xl">
        <span class="text-title-small small-text" style="font-size: 12px !important">{{ item.message }}</span>
      </div>
    </template>
  </v-snackbar-queue>
</template>

<script setup>
import { useSnackbarStore } from '@/stores/snackbarStore';
import { useDisplay } from 'vuetify';

const snackbarStore = useSnackbarStore();
const { smAndDown } = useDisplay();

</script>

<style>
.adjustedMarginSnackbar {
  margin-top: calc(var(--safe-area-top, 0px) + 0px) !important;
  /* padding-top: 100px !important; */
}
.small-text {
  font-size: 0.75rem !important;
}
</style>
