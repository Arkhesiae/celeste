import { useSnackbarStore } from '@/stores/snackbarStore.js';
import { useShifts, useWorkCheck } from '@/queries/planning';
import { useDemands } from '@/queries/demands';

/**
 * Dit aux lectures du planning quelle période le calendrier affiche ; elles la lisent (et la relisent) elles-mêmes.
 *
 * @param calendarDays semaines du mois affiché
 * @param neighbors `{ previousDays, nextDays }` (ref ou computed) ou `null` : avec les mois voisins, les vacations et les demandes
 *   sont chargées de la grille du mois précédent à celle du mois suivant, pour que le calendrier mobile les montre pendant le
 *   glissement ; le contrôle du temps de travail (62 jours au plus côté serveur) reste celui du mois affiché
 */
export function useCalendarData(calendarDays, neighbors = null) {
  const snackbarStore = useSnackbarStore();
  const shifts = useShifts();
  const demands = useDemands();
  const workCheck = useWorkCheck();

  const firstDay = (weeks) => weeks?.[0]?.[0]?.date.toString();
  const lastDay = (weeks) => weeks?.[weeks.length - 1]?.[6]?.date.toString();

  watch(
    calendarDays,
    () => {
      const startDate = firstDay(calendarDays.value);
      if (!startDate) return;
      const endDate = lastDay(calendarDays.value);
      const loaded = {
        startDate: firstDay(neighbors?.value?.previousDays) ?? startDate,
        endDate: lastDay(neighbors?.value?.nextDays) ?? endDate,
      };
      shifts.showPeriod(loaded);
      demands.showPeriod(loaded);
      // La clé des demandes change rarement : changer de mois les relit quand même si elles ne sont plus fraîches
      demands.refresh();
      workCheck.showPeriod(startDate, endDate);
    },
    { immediate: true },
  );

  // Le contrôle du temps de travail, lui, échoue en silence : ses indicateurs disparaissent, rien d'autre
  const notify = (message) => snackbarStore.showNotification(message, 'onError', 'mdi-alert-outline');
  watch(shifts.error, (error) => error && notify(error.message));
  watch(demands.error, (error) => error && notify('Erreur lors du chargement des demandes : ' + error.message));
}
