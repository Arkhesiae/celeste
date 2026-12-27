<template>
  <!-- Frise sur ~1 an : membres actuels, à venir et passés ; les renforts sont hachurés -->
  <div v-if="rows">
    <TeamTimeline :rows="rows" :window="timelineWindow" :today="today" empty-text="Aucun membre sur cette période." />
  </div>

  <!-- Repli : liste simple des membres à la date du jour (frise indisponible) -->
  <v-list v-else bg-color="onBackground" rounded="xl">
    <v-list-item v-for="user in members" :key="user._id" color="primary" rounded="lg" bg-color="onBackground">
      <v-list-item-title> {{ fullName(user) }} </v-list-item-title>
    </v-list-item>
    <v-list-item v-for="user in renforts" :key="user._id">
      <v-list-item-title> {{ fullName(user) }} (Renfort) </v-list-item-title>
    </v-list-item>
  </v-list>
</template>

<script setup>
import { fullName } from '@/utils/names';

const props = defineProps({
  members: {
    type: Array,
    required: true,
  },
  renforts: {
    type: Array,
    required: true,
  },
  // Entrée de la frise pour cette équipe : { members: [{ userId, name, lastName, segments }] } (voir useTeamMembers, queries/users.js)
  timeline: {
    type: Object,
    default: null,
  },
  // Aujourd'hui dans le centre de l'équipe (`YYYY-MM-DD`)
  today: {
    type: String,
    required: true,
  },
  // Fenêtre de la frise : { from, to }
  timelineWindow: {
    type: Object,
    default: null,
  },
});

/** Statut d'un membre aujourd'hui : actuel (permanent / renfort), à venir ou ancien. */
const statusOf = (segments, today) => {
  const current = segments.find((s) => s.from <= today && (s.to === null || s.to >= today));
  if (current) return { rank: 0, badge: current.kind === 'reinforcement' ? 'Renfort' : null };
  if (segments.some((s) => s.from > today)) return { rank: 1, badge: 'À venir' };
  return { rank: 2, badge: 'Ancien' };
};

const rows = computed(() => {
  if (!props.timeline || !props.timelineWindow) return null;
  return props.timeline.members
    .map((member) => {
      const status = statusOf(member.segments, props.today);
      return {
        key: member.userId,
        label: fullName(member),
        badge: status.badge,
        rank: status.rank,
        segments: member.segments,
      };
    })
    .sort((a, b) => a.rank - b.rank || a.label.localeCompare(b.label, 'fr'));
});
</script>
