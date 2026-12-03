// La courbe des points de la carte « points » : le solde passé et son évolution estimée. Le serveur ne garde aucun solde passé : on
// le retrouve depuis le solde d'aujourd'hui en défaisant les transferts exécutés. Une remise à zéro (mutation de centre) n'étant pas
// un transfert, ce qui la précède serait décalé d'autant.
import { Temporal } from 'temporal-polyfill';
import { MIN_POINTS_BALANCE } from '@/config/limits';

const DAY = 86_400_000;
/** Ancienneté maximale montrée */
const HISTORY_DAYS = 180;
/** Durée minimale de la partie estimée */
const FORECAST_DAYS = 30;

const timeOf = (instant) => Temporal.Instant.from(instant).epochMilliseconds;
const deltaOf = ({ flow, amount }) => (flow === 'sent' ? -amount : amount);
/**
 * La demande d'où vient un transfert, null pour un transfert entre collègues. Le serveur enregistre toutes les demandes sous le type
 * `replacement` : seule la description qu'il écrit dit « Permutation » (demand.accept.js)
 */
const demandKindOf = ({ type, description }) => {
  if (!type || type === 'transfer') return null;
  return type === 'swap' || description?.startsWith('Permutation') ? 'swap' : 'replacement';
};

/** Le premier jour de chaque mois entre deux instants, avec son nom abrégé */
export function monthStarts(start, end, timeZone = Temporal.Now.timeZoneId()) {
  const months = [];
  let day = Temporal.Instant.fromEpochMilliseconds(Math.round(start))
    .toZonedDateTimeISO(timeZone)
    .toPlainDate()
    .with({ day: 1 });
  for (;;) {
    const at = day.toZonedDateTime(timeZone).epochMilliseconds;
    if (at > end) return months;
    if (at >= start) months.push({ at, label: day.toLocaleString('fr-FR', { month: 'short' }) });
    day = day.add({ months: 1 });
  }
}

const withStatus = (transactions, status) =>
  transactions
    .filter((transaction) => transaction.status === status && transaction.effectiveAt)
    .map((transaction) => ({ ...transaction, at: timeOf(transaction.effectiveAt) }))
    .sort((a, b) => a.at - b.at);

/**
 * Les transferts en attente appliqués au solde, dans l'ordre de leurs dates, comme le fait la tâche des transferts : un débit qui
 * passerait sous le minimum est annulé, pas exécuté.
 * @param {number} balance - solde actuel
 * @returns {{ applied: Array<{ transaction: Object, points: number }>, short: Object[] }} `applied` : ceux qui passent, avec le solde
 *   après chacun ; `short` : ceux qui feraient passer sous le minimum (les objets reçus, avec leur `at` en plus)
 */
export function applyPendingTransfers(balance, transactions) {
  let running = balance;
  const applied = [];
  const short = [];
  for (const transaction of withStatus(transactions, 'pending')) {
    const delta = deltaOf(transaction);
    if (delta < 0 && running + delta < MIN_POINTS_BALANCE) {
      short.push(transaction);
      continue;
    }
    running += delta;
    applied.push({ transaction, points: running });
  }
  return { applied, short };
}

/**
 * @param {number} balance - solde actuel
 * @param {Array<{ flow: 'sent'|'received', amount: number, status: string, effectiveAt: string }>} transactions
 * @param {number} [now] - en millisecondes
 * @returns {{ start: number, now: number, end: number, past: Array<{ at: number, points: number }>,
 *   future: Array<{ at: number, points: number }>, estimate: number|null }} `past` et `future` sont des paliers : le solde à partir
 *   de `at` (avec `demand`, 'replacement' | 'swap' | null, pour un palier né d'un transfert).
 *   Le premier de `past` est au début de la courbe, le premier de `future` est le solde actuel ; `estimate` est le solde
 *   après les transferts en attente, null quand il n'y en a pas
 */
export function buildPointsTrack(balance, transactions, now = Temporal.Now.instant().epochMilliseconds) {
  const done = withStatus(transactions, 'completed').filter(({ at }) => at >= now - HISTORY_DAYS * DAY);

  // À rebours : le solde d'avant un transfert est celui d'après, moins ce qu'il a apporté
  let before = balance;
  const changes = [...done].reverse().map((transaction) => {
    const point = { at: Math.min(transaction.at, now), points: before, demand: demandKindOf(transaction) };
    before -= deltaOf(transaction);
    return point;
  });
  changes.reverse();

  // Un peu de palier avant le premier mouvement, pour qu'il se voie
  const first = changes[0]?.at ?? now - FORECAST_DAYS * DAY;
  const start = Math.max(first - Math.max((now - first) * 0.15, DAY), now - HISTORY_DAYS * DAY);
  const past = [{ at: Math.min(start, first), points: before }, ...changes];

  const future = [
    { at: now, points: balance },
    // Un transfert échu qui attend encore la tâche : à partir de maintenant
    ...applyPendingTransfers(balance, transactions).applied.map(({ transaction, points }) => ({
      at: Math.max(transaction.at, now),
      points,
      demand: demandKindOf(transaction),
    })),
  ];

  const last = future.at(-1).at;
  return {
    start: past[0].at,
    now,
    end: Math.max(now + FORECAST_DAYS * DAY, last + (last - now) * 0.15),
    past,
    future,
    estimate: future.length > 1 ? future.at(-1).points : null,
  };
}
