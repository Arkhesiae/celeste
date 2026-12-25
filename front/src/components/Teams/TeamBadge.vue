<template>
  <div class="team-badge d-flex align-center justify-center">
    <span class="text-truncate font-weight-bold opacity-80">{{ name }}</span>
  </div>
</template>

<script setup>
// Le nom d'une équipe dans un petit rond, à côté du nom d'une personne
defineProps({
  name: {
    type: String,
    default: '',
  },
});
</script>

<style scoped>
.team-badge {
  height: 14px;
  width: 14px;
  border-radius: 50%;
  border: 1px solid rgba(var(--v-theme-primary), 0.02);
  background-color: rgba(var(--v-theme-primary), 0.1);
  font-size: 0.625rem;
}
</style>
