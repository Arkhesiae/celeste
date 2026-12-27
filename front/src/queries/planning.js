// Modification importante (2026-11-29) : le planning est lu avec Pinia Colada ; les stores `shiftStore` et `workCheckStore`
// n'existent plus.
//  - la **période affichée** est un état partagé (`defineQuery`) : le calendrier la choisit avec `showPeriod`, les autres la lisent ;
//  - la période précédente reste à l'écran pendant que la nouvelle est lue ;
//  - après une écriture, le planning et le contrôle du temps de travail sont relus avant que l'appelant reprenne ; les demandes et le
//    parcours XP le sont en arrière-plan (`CALENDAR_CHANGE`) : plus aucun jour à retoucher à la main.
import { computed, ref, shallowRef } from 'vue';
import { defineQuery, defineQueryOptions, useQuery } from '@pinia/colada';
import { Temporal } from 'temporal-polyfill';
import { vacationService } from '@/services/vacationService';
import { userService } from '@/services/userService';
import { planningModificationService } from '@/services/planningModificationService';
import { useAuthStore } from '@/stores/authStore';
import { todayKey } from '@/queries/centers';
import { CALENDAR_CHANGE, KEYS, useWrite } from '@/queries/shared';
import { dayKeyOfEntry, toDayEntry } from '@/utils/toDayEntry';

/**
 * La période par défaut : les semaines complètes du mois précédent au mois suivant. Ce sont celles que le calendrier affiche
 * (`useCalendar`) : la lecture faite au démarrage est la sienne.
 */
export function defaultPeriod() {
  const month = Temporal.PlainYearMonth.from(todayKey());
  const first = month.subtract({ months: 1 }).toPlainDate({ day: 1 });
  const next = month.add({ months: 1 });
  const last = next.toPlainDate({ day: next.daysInMonth });
  return {
    startDate: first.subtract({ days: first.dayOfWeek - 1 }).toString(),
    endDate: last.add({ days: 7 - last.dayOfWeek }).toString(),
  };
}

/** Mes vacations d'une période : jour `YYYY-MM-DD` -> vacation */
export const shiftsQuery = defineQueryOptions(({ userId, startDate, endDate }) => ({
  key: [...KEYS.planning, 'shifts', userId ?? '', startDate, endDate],
  query: async () => {
    const entries = await vacationService.fetchVacationsOfUser(userId, { startDate, endDate });
    return new Map(
      entries.filter(dayKeyOfEntry).map((entry) => [dayKeyOfEntry(entry), toDayEntry(entry, dayKeyOfEntry(entry))]),
    );
  },
  enabled: !!userId,
}));

export const useShifts = defineQuery(() => {
  const authStore = useAuthStore();
  const period = shallowRef(defaultPeriod());
  const query = useQuery(() => ({
    ...shiftsQuery({ userId: authStore.userData.userId, ...period.value }),
    placeholderData: (previous) => previous,
  }));
  const shiftsByDay = computed(() => query.data.value ?? new Map());
  /** @param {{ startDate: string, endDate: string }} dates */
  const showPeriod = (dates) => (period.value = dates);
  return { ...query, shiftsByDay, showPeriod };
});

/**
 * Le contrôle du temps de travail (les règles sont celles du serveur) : par jour, temps travaillé et repos avant la vacation,
 * et les périodes de 7 jours. Sans réponse, les indicateurs disparaissent, rien d'autre.
 */
export const workCheckQuery = defineQueryOptions(({ userId, from, to }) => ({
  key: [...KEYS.planning, 'work-check', userId ?? '', from ?? '', to ?? ''],
  query: () => userService.fetchWorkCheck(userId, from, to),
  enabled: !!userId && !!from,
}));

/** Celui de la période affichée par le calendrier (62 jours au plus côté serveur) */
export const useWorkCheck = defineQuery(() => {
  const authStore = useAuthStore();
  const period = ref(null); // { from, to }
  const query = useQuery(() => workCheckQuery({ userId: authStore.userData.userId, ...period.value }));
  const daysByDate = computed(() => Object.fromEntries((query.data.value?.days ?? []).map((day) => [day.date, day])));
  const windows = computed(() => query.data.value?.windows ?? []);
  const limits = computed(() => query.data.value?.limits ?? null);
  const issues = computed(() => query.data.value?.issues ?? []);
  const showPeriod = (from, to) => (period.value = { from, to });
  return { ...query, daysByDate, windows, limits, issues, showPeriod };
});

/** Les écritures du planning ; chacune renvoie la réponse du serveur. `needsApproval` : rien n'est écrit, à confirmer */
export function usePlanningActions() {
  const authStore = useAuthStore();
  const write = (action) => useWrite(action, CALENDAR_CHANGE);
  return {
    registerEntry: write((payload) => planningModificationService.registerEntry(payload)),
    deleteAssignment: write((dateKey) =>
      planningModificationService.deleteAssignment(authStore.userData.userId, dateKey),
    ),
    restoreInitialShift: write((dateKey) => planningModificationService.undoMods(authStore.userData.userId, dateKey)),
    setDayComment: write((dateKey, comment) => planningModificationService.setDayComment(dateKey, comment)),
  };
}
