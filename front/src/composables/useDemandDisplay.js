import { computed, onMounted, onUnmounted, ref, toValue } from 'vue';
import { Temporal } from 'temporal-polyfill';
import { useDirectory } from '@/queries/users';
import { useMyCenterTeams } from '@/queries/teams';
import { useAuthStore } from '@/stores/authStore';
import { getDisplayShiftName, getEffectiveShiftTimes } from '@/utils/getEffectiveShiftTimes';
import { sameId } from '@/utils/ids';

const plural = (count, unit) => `${count} ${unit}${count > 1 ? 's' : ''}`;

/** « 5 minutes », « 3 heures », « 2 jours » */
const ageLabel = (createdAt, now) => {
  if (!createdAt) return '';
  const minutes = Math.max(0, Math.floor((now - Temporal.Instant.from(createdAt).epochMilliseconds) / 60_000));
  if (minutes < 60) return plural(minutes, 'minute');
  const hours = Math.floor(minutes / 60);
  return hours < 24 ? plural(hours, 'heure') : plural(Math.floor(hours / 24), 'jour');
};

/**
 * Ce que les cartes et la fenêtre d'une demande affichent : les personnes, la vacation offerte (nom et horaires de la variante
 * choisie), les points et l'ancienneté. Une seule règle pour toutes ; à appeler au niveau supérieur de `setup`.
 * @param source - la demande : valeur, ref ou fonction
 */
export function useDemandDisplay(source) {
  const { getUser } = useDirectory();
  const { getTeam } = useMyCenterTeams();
  const authStore = useAuthStore();

  const demand = computed(() => toValue(source));

  // Le serveur renvoie, selon la lecture, le compte ou l'équipe entiers ou seulement leur id
  const personOf = (value) => (value?.name ? value : (getUser(value) ?? null));
  const teamNameOf = (team) => (team ? (team.name ?? getTeam(team)?.name ?? '') : 'N/A');

  const poster = computed(() => personOf(demand.value?.posterId));
  const accepter = computed(() => personOf(demand.value?.accepterId));
  const isOwner = computed(() => sameId(demand.value?.posterId, authStore.userData.userId));
  const isAccepter = computed(() => sameId(demand.value?.accepterId, authStore.userData.userId));
  const isAccepted = computed(() => Boolean(demand.value?.accepterId));

  const posterShift = computed(() => demand.value?.posterShift);
  const shiftName = computed(() => getDisplayShiftName(posterShift.value));
  const shiftHours = computed(
    () =>
      getEffectiveShiftTimes(posterShift.value?.shift, posterShift.value?.selectedVariation) ?? {
        startTime: '',
        endTime: '',
        endsNextDay: false,
      },
  );

  // Les points dépendent encore de ce que choisira l'accepteur : remplacement ou permutation, ou permutations de valeurs différentes
  const hasVariablePoints = computed(() => {
    if (!demand.value || isAccepted.value) return false;
    if (demand.value.type === 'hybrid') return true;
    if (demand.value.type !== 'switch') return false;
    return new Set(demand.value.acceptedSwitches?.map((option) => option.points)).size > 1;
  });

  /** Acceptée : les points de l'option retenue. En attente : ceux du remplacement, sinon de la permutation ('' s'ils varient) */
  const totalPoints = computed(() => {
    const { type, points, acceptedSwitches = [], accepterShift } = demand.value ?? {};
    if (accepterShift?.shift) {
      return acceptedSwitches.find((option) => sameId(option.shift, accepterShift.shift))?.points ?? 0;
    }
    if (type === 'switch') return hasVariablePoints.value ? '' : (acceptedSwitches[0]?.points ?? 0);
    return points ?? 0;
  });

  // Relue chaque minute
  const now = ref(Temporal.Now.instant().epochMilliseconds);
  let ticker;
  onMounted(() => {
    ticker = setInterval(() => (now.value = Temporal.Now.instant().epochMilliseconds), 60_000);
  });
  onUnmounted(() => clearInterval(ticker));
  const age = computed(() => ageLabel(demand.value?.createdAt, now.value));

  return {
    poster,
    accepter,
    isOwner,
    isAccepter,
    isAccepted,
    teamNameOf,
    shiftName,
    shiftHours,
    hasVariablePoints,
    totalPoints,
    age,
  };
}
