<template>
  <!-- Le niveau d'une personne à côté de son nom : sa médaille (le numéro) et le nom du niveau -->
  <span class="level-tag" :style="metalVars(level.metal)" :title="`Niveau ${level.number} · ${level.name}`">
    <LevelMedal :metal="level.metal" :prismatic="level.prismatic" :size="22" :still="still">{{
      level.number
    }}</LevelMedal>
    <span class="text-truncate">{{ level.name }}</span>
  </span>
</template>

<script setup>
import LevelMedal from './LevelMedal.vue';
import { metalVars } from './metals';
import { levelOf } from './quests';

const props = defineProps({
  // `user.onboarding?.xp` pour un collègue, `progress.xp` de `useOnboarding` pour soi
  xp: { type: Number, default: 0 },
  /** Sans animation : dans les listes */
  still: { type: Boolean, default: false },
});

const level = computed(() => levelOf(props.xp));
</script>

<style scoped>
.level-tag {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  max-width: 100%;
  padding: 2px 10px 2px 2px;
  border-radius: 999px;
  background: color-mix(in srgb, var(--metal-base) 24%, transparent);
  color: rgb(var(--v-theme-onSurface));
  font-size: 11px;
  font-weight: 700;
  line-height: 1.4;
}
</style>
