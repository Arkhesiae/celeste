/**
 * La forme sous laquelle le calendrier garde un jour (voir `queries/planning.js`) à partir de la réponse du serveur.
 * @param {object} entry - un jour de `computeUserShifts`
 */
export function toDayEntry(entry) {
  return {
    type: entry.type,
    baseShift: entry.baseShift,
    shiftData: entry.shiftData,
    startTime: entry.startTime,
    endTime: entry.endTime,
    presence: entry.presence,
    substitution: entry.substitution,
    comment: entry.comment,
    isBaseShift: entry.isBaseShift,
    history: entry.history,
    wasPatched: entry.wasPatched,
    concurrentShifts: entry.concurrentShifts ?? [],
  };
}
