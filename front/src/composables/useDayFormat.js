import { useDate } from 'vuetify';
import { todayKey } from '@/queries/centers';

/**
 * Les jours tels que l'écran les écrit, avec le format de dates de Vuetify (en français) : un seul endroit, pour que le jour d'une
 * demande s'écrive pareil sur une carte, dans sa fenêtre et dans l'administration. À appeler au niveau supérieur de `setup`.
 *  - `fullDay(day)`  : le jour en entier, année comprise (« lundi 7 décembre 2026 ») ; '' sans jour ;
 *  - `dayLabel(day)` : l'année n'est écrite que si ce n'est pas l'année en cours (« lundi 7 décembre »), pour les listes.
 */
export function useDayFormat() {
  const adapter = useDate();

  const fullDay = (day) => (day ? adapter.format(day, 'fullDate') : '');

  const dayLabel = (day) => {
    if (!day) return '';
    const sameYear = day.slice(0, 4) === todayKey().slice(0, 4);
    return adapter.format(day, sameYear ? 'normalDate' : 'fullDate');
  };

  return { fullDay, dayLabel };
}
