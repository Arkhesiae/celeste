/**
 * **La** définition d'une demande passée : son jour (celui de la vacation proposée) est avant aujourd'hui **dans le fuseau de son
 * centre** ; le jour même n'est pas passé. Écrite ici seulement, sous deux formes qui doivent dire la même chose : en code
 * (`isPastDay` pour un jour, `isPastDemand` pour une demande)
 * et en requête Mongo (`pastDemandFilter`, et son contraire `upcomingDemandFilter`). `today` est le jour courant du centre
 * (`todayIn`), chaîne YYYY-MM-DD ou PlainDate.
 */
import { dayFilter, posterDayOf } from '../../utils/dates/dayAccess.js';
import { todayIn } from '../../utils/dates/plainDate.js';
import { AppError } from '../../error/AppError.js';
import { getCenterTimeZone } from '../center/center.timezone.js';

export const isPastDay = (day, today) => String(day) < String(today);
export const isPastDemand = (demand, today) => isPastDay(posterDayOf(demand), today);

const posterDayFilter = (condition) => dayFilter('posterShift.day', 'posterShift.date', condition);
export const pastDemandFilter = (today) => posterDayFilter({ lt: String(today) });
export const upcomingDemandFilter = (today) => posterDayFilter({ gte: String(today) });

/**
 * Refuse (400 DEMAND_PAST) un jour passé pour le centre : le passé ne change plus. La même règle pour publier, accepter,
 * annuler et se désister, que la tâche d'expiration ait déjà clos la demande ou non. Ne concerne que les actions d'une
 * personne : les nettoyages du système passent par `demand.cascade.js`, qui ne la contrôle pas.
 */
export const assertDayNotPast = async (day, centerId) => {
    if (isPastDay(day, todayIn(await getCenterTimeZone(centerId)))) {
        throw new AppError('Le jour de cette demande est passé', 400, 'DEMAND_PAST');
    }
};

export const assertDemandNotPast = (demand) => assertDayNotPast(posterDayOf(demand), demand.centerId);
