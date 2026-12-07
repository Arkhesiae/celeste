<template>
  <v-badge :model-value="badge" color="error" icon="mdi-exclamation-thick" overlap location="top start">
    <!-- Cadre de niveau (la personne l'a choisi) : un anneau du métal de son niveau, à la place du liseré -->
    <div
      v-if="level"
      class="user-avatar__frame"
      :class="{ 'user-avatar__frame--prismatic': level.prismatic }"
      :style="[metalVars(level.metal), { padding: `${frameWidth}px` }]"
      role="img"
      :aria-label="`Avatar, niveau ${level.number} · ${level.name}`"
      :title="`Niveau ${level.number} · ${level.name}`"
    >
      <div class="user-avatar__core">
        <v-avatar :size="size" :variant="ring ? 'flat' : variant" :color="ring ? undefined : color">
          <v-img v-if="src" :src="src" alt="Avatar" />
          <span v-else-if="letters" class="user-avatar__letters" :style="lettersStyle">{{ letters }}</span>
          <v-icon v-else :icon="icon" :size="iconSize" />
        </v-avatar>
      </div>
      <!-- La couleur ne suffit pas : à partir d'une certaine taille, le numéro du niveau est écrit -->
      <LevelMedal
        v-if="size >= MEDAL_FROM_SIZE"
        class="user-avatar__medal"
        :metal="level.metal"
        :prismatic="level.prismatic"
        :size="Math.round(size * 0.42)"
        still
        aria-hidden="true"
      >
        {{ level.number }}
      </LevelMedal>
    </div>

    <!-- Avec `ring`, un liseré en dégradé primaire entoure l'avatar (2 px de chaque côté) -->
    <div v-else-if="ring" class="user-avatar__ring" :style="{ width: `${size + 4}px`, height: `${size + 4}px` }">
      <v-avatar :size="size" variant="flat" class="user-avatar__inner">
        <v-img v-if="src" :src="src" alt="Avatar" />
        <span v-else-if="letters" class="user-avatar__letters" :style="lettersStyle">{{ letters }}</span>
        <v-icon v-else :icon="icon" :size="iconSize" />
      </v-avatar>
    </div>

    <v-avatar v-else :size="size" :variant="variant" :color="color">
      <v-img v-if="src" :src="src" alt="Avatar" />
      <span v-else-if="letters" class="user-avatar__letters" :style="lettersStyle">{{ letters }}</span>
      <v-icon v-else :icon="icon" :size="iconSize" />
    </v-avatar>
  </v-badge>
</template>

<script setup>
import { API_URL } from '@/config/api.js';
import { useAuthStore } from '@/stores/authStore.js';
import LevelMedal from '@/onboarding/LevelMedal.vue';
import { metalVars } from '@/onboarding/metals';
import { useOnboarding } from '@/onboarding/queries';
import { levelOf } from '@/onboarding/quests';

/** En dessous, le numéro du niveau serait illisible : le cadre seul, et le niveau en infobulle */
const MEDAL_FROM_SIZE = 40;

// L'avatar d'une personne, partout où il y en a un. Pour quelqu'un d'autre : `user` (même `null` quand son compte est inconnu),
// ou `avatar` / `name`. Sans rien de cela, c'est celui de l'utilisateur connecté.
const props = defineProps({
  // Diamètre de l'avatar en px (liseré ou cadre non compris)
  size: {
    type: [Number, String],
    default: 40,
  },
  // Le compte tel que le serveur le renvoie : `{ name, lastName, avatar, avatarFrameXp }`
  user: {
    type: Object,
    default: undefined,
  },
  // Chemin de l'image, tel que le serveur le renvoie (préfixé par API_URL ici)
  avatar: {
    type: String,
    default: undefined,
  },
  name: {
    type: String,
    default: undefined,
  },
  // Les lettres montrées sans image, quand elles ne viennent pas du nom
  initials: {
    type: String,
    default: undefined,
  },
  // Nombre de lettres tirées de `user` : 1 (prénom) ou 2 (prénom et nom)
  letterCount: {
    type: Number,
    default: 1,
  },
  // Liseré en dégradé primaire autour de l'avatar (désactivé : `variant` et `color`)
  ring: {
    type: Boolean,
    default: true,
  },
  // Pastille rouge « ! » (par exemple : numéro de téléphone manquant)
  badge: {
    type: Boolean,
    default: false,
  },
  // Sans image : les lettres du nom ou une icône (« icon »)
  fallback: {
    type: String,
    default: 'initial',
    validator: (value) => ['icon', 'initial'].includes(value),
  },
  icon: {
    type: String,
    default: 'mdi-account',
  },
  // Fond de l'avatar sans liseré
  variant: {
    type: String,
    default: 'tonal',
  },
  color: {
    type: String,
    default: undefined,
  },
});

const authStore = useAuthStore();

const isOwn = props.user === undefined && props.avatar === undefined && props.name === undefined;
// La progression n'est lue que pour mon propre avatar : celle des autres vient avec leur compte
const ownProgress = isOwn ? useOnboarding().progress : null;

const person = computed(() => (isOwn ? authStore.userData : (props.user ?? null)));

const avatarPath = computed(() => props.avatar ?? person.value?.avatar);
const src = computed(() => (avatarPath.value ? `${API_URL}${avatarPath.value}` : null));

const letters = computed(() => {
  if (props.fallback !== 'initial') return '';
  if (props.initials !== undefined) return props.initials;
  const first = (props.name ?? person.value?.name ?? '').slice(0, 1);
  return props.letterCount > 1 ? `${first}${(person.value?.lastName ?? '').slice(0, 1)}` : first;
});

// Les lettres et l'icône suivent le diamètre ; deux lettres sont un peu plus petites qu'une
const lettersStyle = computed(() => ({
  fontSize: `${Math.max(7, Math.round(props.size * (letters.value.length > 1 ? 0.36 : 0.45)))}px`,
}));
const iconSize = computed(() => Math.round(props.size * 0.6));

/** Les XP qui font le cadre, ou `null` : la personne ne l'a pas choisi, ou ils ne sont pas lus */
const frameXp = computed(() => {
  if (!isOwn) return person.value?.avatarFrameXp ?? null;
  if (!authStore.userData?.preferences?.avatarFrame) return null;
  return ownProgress.value?.xp ?? null;
});
const level = computed(() => (frameXp.value === null ? null : levelOf(frameXp.value)));
const frameWidth = computed(() => Math.max(2, Math.round(props.size * 0.08)));
</script>

<style scoped>
.user-avatar__ring {
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  background: linear-gradient(90deg, rgb(var(--v-theme-primary)) 20%, transparent 120%);
}

.user-avatar__inner {
  background-color: rgb(var(--v-theme-surface));
}

.user-avatar__frame {
  position: relative;
  display: inline-flex;
  flex: none;
  border-radius: 50%;
  background: conic-gradient(
    from 210deg,
    var(--metal-light),
    var(--metal-base),
    var(--metal-dark),
    var(--metal-base),
    var(--metal-light),
    var(--metal-base),
    var(--metal-dark),
    var(--metal-light)
  );
}

/* Le dernier niveau : un anneau irisé, comme sa médaille */
.user-avatar__frame--prismatic {
  background: conic-gradient(from 210deg, #ff9ad5, #b9a4ff, #7ff3e1, #fff2a8, #a5e8fa, #ff9ad5);
}

/* Fond opaque sous l'avatar : un fond teinté laisserait voir le métal au travers */
.user-avatar__core {
  display: flex;
  border-radius: 50%;
  background: rgb(var(--v-theme-surface));
}

.user-avatar__letters {
  line-height: 1;
  font-weight: 600;
}

.user-avatar__medal {
  position: absolute;
  right: -4px;
  bottom: -4px;
}
</style>
