import { useWorkCheck } from '@/queries/planning';
import { issuesOfMonth } from '@/utils/planningIssues';

/**
 * Les anomalies du mois affiché par un calendrier, et celle que l'utilisateur a choisie. La période lue est celle que le
 * calendrier annonce (`useCalendarData`).
 *
 * @param {Ref<number>} year
 * @param {Ref<number>} month - 1 à 12
 * @returns `{ ready, types, selected, flaggedDays, toggle }` ; `flaggedDays` : `{ jour: libellé de l'anomalie choisie }`
 */
export function usePlanningIssues(year, month) {
  const { data, issues } = useWorkCheck();
  const selectedCode = ref(null);

  const types = computed(() => issuesOfMonth(issues.value, `${year.value}-${String(month.value).padStart(2, '0')}`));
  // Gardé d'un mois à l'autre : sans occurrence dans le mois affiché, rien n'est choisi ni mis en évidence
  const selected = computed(() => types.value.find((type) => type.code === selectedCode.value) ?? null);
  const flaggedDays = computed(() =>
    Object.fromEntries((selected.value?.days ?? []).map((day) => [day, selected.value.label])),
  );
  const toggle = (code) => (selectedCode.value = selectedCode.value === code ? null : code);

  // Sans réponse du serveur (en cours ou en échec), on ne prétend pas qu'il n'y a rien à signaler
  return { ready: computed(() => !!data.value), types, selected, flaggedDays, toggle };
}
