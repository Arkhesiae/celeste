<template>
  <v-card elevation="0" class="podium-card pa-6">
    <div class="d-flex align-start justify-space-between ga-3 mb-2">
      <div class="d-flex flex-column min-width-0">
        <span class="text-body-small text-uppercase opacity-70">Podium</span>
        <span class="text-title-medium font-weight-bold">Meilleurs remplaçants</span>
      </div>
      <UndrawWinners class="art-illustration art-illustration--static flex-none mt-n3" style="width: 60px ;" />
    </div>

    <!-- La liste suit le classement (lecteurs d'écran) ; l'affichage met le premier au milieu (`order`) -->
    <ol v-if="replacers.length" class="podium" role="list">
      <li v-for="(person, index) in replacers" :key="person._id" class="podium__place" :style="{ order: ORDER[index] }">
        <!-- Seul le premier est animé : les formes jaillissent sans fin de derrière son avatar -->
        <ShapeBurst
          v-if="index === 0"
          trigger="continuous"
          :count="10"
          :distance="44"
          :size="28"
          :outlined="false"
          :duration="4200"
          easing="cubic-bezier(0.3, 0.5, 0.6, 1)"
          :spin="200"
        >
          <UserAvatar :size="72" :avatar="person.avatar" :name="person.name" />
        </ShapeBurst>
        <UserAvatar v-else :size="52" :avatar="person.avatar" :name="person.name" />

        <span
          class="podium__name text-body-medium font-weight-bold text-truncate"
          :title="`${person.name} ${person.lastName}`"
        >
          {{ shortName(person) }}
        </span>
        <span class="text-body-small opacity-80 text-center"
          >{{ person.count }} remplacement{{ person.count > 1 ? 's' : '' }}</span
        >

        <div class="podium__step" :class="`podium__step--${index + 1}`">
          <ShapeBadge
            :shape="BADGES[index].shape"
            :tone="BADGES[index].tone"
            :opacity="1 - index*0.3"
            size="38px"
            :aria-label="`Rang ${person.rank}`"
            role="img"
          >
            {{ person.rank }}
          </ShapeBadge>
        </div>
      </li>
    </ol>

    <p v-else class="text-body-medium text-center py-6 ma-0">
      Aucun remplacement réalisé sur la période : le podium est libre !
    </p>
  </v-card>
</template>

<script setup>
defineProps({
  // Trois personnes au plus, déjà classées : [{ _id, name, lastName, avatar, count, rank }]
  replacers: { type: Array, required: true },
});

// Deuxième, premier, troisième
const ORDER = [2, 1, 3];
const BADGES = [
  { shape: 'hexagon', tone: 'secondary' },
  { shape: 'hexagon', tone: 'secondary' },
  { shape: 'hexagon', tone: 'secondary' },
];

const shortName = ({ name, lastName }) => (lastName ? `${name} ${lastName.slice(0, 1)}.` : name);
</script>

<style scoped>
.podium-card {
  background: rgba(var(--v-theme-secondary), 0.16);
}

.podium {
  display: flex;
  justify-content: center;
  align-items: flex-end;
  gap: 8px;
  list-style: none;
  padding: 24px 0 0;
  margin: 0;
}

.podium__place {
  display: flex;
  flex-direction: column;
  align-items: center;
  flex: 1 1 0;
  min-width: 0;
  max-width: 180px;
  gap: 2px;
}

.podium__name {
  max-width: 100%;
  margin-top: 6px;
}

.podium__step {
  display: flex;
  justify-content: center;
  align-items: flex-start;
  align-self: stretch;
  margin-top: 8px;
  padding-top: 8px;
  border-radius: 16px 16px 4px 4px;
  background: rgba(var(--v-theme-surface), 0.7);
}

.podium__step--1 {
  height: 96px;
  background: rgba(var(--v-theme-secondary), 0.45);
}

.podium__step--2 {
  height: 72px;
}

.podium__step--3 {
  height: 56px;
}
</style>
