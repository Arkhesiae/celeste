import { parseShiftDateTime } from '@/utils/parseShiftDateTime';

/** Le jour (`YYYY-MM-DD`) d'une vacation renvoyée par le serveur ; null sans date */
export const dayKeyOfEntry = (entry) => {
  if (!entry?.date) return null;
  return typeof entry.date === 'string' ? entry.date.split('T')[0] : new Date(entry.date).toISOString().split('T')[0];
};

/**
 * La forme sous laquelle le calendrier garde un jour (voir `queries/planning.js`) à partir de la réponse du serveur.
 * @param {object} entry - un jour de `computeUserShifts`
 * @param {string} dateKey - son jour `YYYY-MM-DD`
 */
export function toDayEntry(entry, dateKey) {
  const { date, shiftData, startTime, endTime } = entry;
  const endsNextDay = shiftData?.shift?.endsNextDay ?? false;
  const hasHours = Boolean(startTime && endTime);

  return {
    type: entry.type,
    baseShift: entry.baseShift,
    shiftData,
    startTime,
    endTime,
    presence: entry.presence,
    substitution: entry.substitution,
    comment: entry.comment,
    start: hasHours ? parseShiftDateTime(date || dateKey, startTime, false) : undefined,
    end: hasHours ? parseShiftDateTime(date || dateKey, endTime, endsNextDay) : undefined,
    isBaseShift: entry.isBaseShift,
    history: entry.history,
    wasPatched: entry.wasPatched,
    concurrentShifts: entry.concurrentShifts ?? [],
  };
}
