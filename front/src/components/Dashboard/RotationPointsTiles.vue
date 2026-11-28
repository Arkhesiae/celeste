<template>
  <!-- Aide sous le tour de service actif : les jours travaillés de son cycle et les points de chacun, tels que réglés dans le tour -->
  <section v-if="days.length" class="mb-4" :class="smAndDown ? 'mx-4' : 'mx-0'" :aria-labelledby="titleId">
    <h3 :id="titleId" class="text-body-small text-uppercase text-disabled mb-2">Points par jour</h3>

    <!-- Une vraie liste ; `role` : Safari la perd sans ses puces -->
    <Swiper
      :modules="[FreeMode]"
      free-mode
      grab-cursor
      slides-per-view="auto"
      :space-between="6"
      wrapper-tag="ul"
      class="points-swiper"
      role="presentation"
    >
      <SwiperSlide v-for="day in days" :key="day.id" tag="li" class="points-slide">
        <div class="tile tile--static day--work points-tile align-center" :title="day.hint">
          <span class="text-label-large font-weight-bold">{{ day.name }}</span>
          <span class="text-label-small opacity-80">{{ day.points }} pts</span>
        </div>
      </SwiperSlide>
    </Swiper>
  </section>
</template>

<script setup>
import { computed, useId } from 'vue';
import { useDisplay } from 'vuetify';
import { Swiper, SwiperSlide } from 'swiper/vue';
import { FreeMode } from 'swiper/modules';
import 'swiper/css';
import 'swiper/css/free-mode';
import { useRotationStore } from '@/stores/rotationStore.js';
import { useAuthStore } from '@/stores/authStore.js';

const { smAndDown } = useDisplay();
const rotationStore = useRotationStore();
const authStore = useAuthStore();
const titleId = useId();

/**
 * Les jours travaillés du tour de service actif du centre de l'utilisateur, dans l'ordre du cycle ; vide sans tour actif ou avant
 * chargement
 */
const days = computed(() => {
  const active = rotationStore.getActiveRotationForCenter(authStore.userData.centerId);
  // La liste des périodes ne porte pas les jours : ils sont lus sur le tour lui-même
  const rotation = active ? rotationStore.findRotationById(active._id) : null;

  return (rotation?.days ?? [])
    .map((shift, index) => {
      const hours = shift.default?.startTime ? ` : ${shift.default.startTime} - ${shift.default.endTime}` : '';
      return {
        id: shift._id,
        type: shift.type,
        name: shift.name,
        points: shift.default?.points,
        hint: `Jour ${index + 1}${hours}`,
      };
    })
    .filter((day) => day.type === 'work');
});
</script>

<style scoped>
/* Les diapositives prennent la largeur de leur tuile : aucun nom n'est coupé */
.points-slide {
  width: auto;
}

.points-swiper :deep(ul) {
  list-style: none;
  padding: 0;
}

.points-tile {
  min-width: 56px;
  min-height: 0;
  padding: 4px 8px;
  gap: 0;
  --tile-radius: 12px;
}
</style>
