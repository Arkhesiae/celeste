<template>
  <!-- Les 7 prochains jours à partir d'aujourd'hui : travail cumulé et plus long repos, comparés aux limites du serveur (la tuile du calendrier,
       sans ses commandes). Rien ne s'affiche tant que le serveur n'a pas répondu, ni s'il échoue : le tableau de bord n'en a pas besoin. -->
  <section v-if="limits" class="mb-4">
    <div class="d-flex align-center justify-space-between ga-4 mb-2">
      <div class="d-flex flex-column" style="min-width: 0">
        <span class="text-title-large font-weight-medium">Mes 7 prochains jours</span>
        <span class="text-body-small text-medium-emphasis">Travail et repos à venir, à partir d'aujourd'hui</span>
      </div>
      <UndrawChilling class="art-illustration art-illustration--static flex-none" style="width: 110px" />
    </div>

    <WorkWindowTile
      headerless
      controls-disabled
      :window-start="start"
      :windows="windows"
      :days-by-date="daysByDate"
      :limits="limits"
    />
  </section>
</template>

<script setup>
import { Temporal } from 'temporal-polyfill';
import { useAuthStore } from '@/stores/authStore.js';
import { useQuery } from '@pinia/colada';
import { workCheckQuery } from '@/queries/planning';
import { useCenters } from '@/queries/centers';

const authStore = useAuthStore();
const { timeZoneOf } = useCenters();

// Sa propre période : celle du calendrier (`useWorkCheck`) ne doit ni changer ni être suivie. « Aujourd'hui » est le jour du
// centre, comme pour le serveur, pas celui du navigateur
const today = computed(() => Temporal.Now.plainDateISO(timeZoneOf(authStore.userData.centerId)));
const start = computed(() => today.value.toString());
const { data } = useQuery(() =>
  workCheckQuery({
    userId: authStore.userData.userId,
    from: start.value,
    to: today.value.add({ days: 6 }).toString(),
  }),
);
const windows = computed(() => data.value?.windows ?? []);
const daysByDate = computed(() => Object.fromEntries((data.value?.days ?? []).map((day) => [day.date, day])));
// Sans réponse, la tuile reste cachée
const limits = computed(() => data.value?.limits ?? null);
</script>
