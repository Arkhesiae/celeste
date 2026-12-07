/**
 * Un jour qui porte deux vacations (`concurrentShifts` d'un jour du planning ou d'une case de la grille) : la phrase qui le dit,
 * partout la même. Chaîne vide quand il n'y a rien à signaler.
 */
export const concurrentShiftsLabel = (day) => {
  const held = day?.concurrentShifts ?? [];
  if (!held.length) return '';
  const list = held
    .map(({ shift, name, startTime, endTime }) => {
      const shiftName = shift?.name ?? name;
      return startTime && endTime ? `${shiftName} (${startTime}–${endTime})` : shiftName;
    })
    .join(' et ');
  return held.length > 1
    ? `Attention, deux vacations ce jour : ${list}`
    : `Attention, vous tenez encore ${list} ce jour`;
};
