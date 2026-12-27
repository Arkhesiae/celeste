/** Libellés et icônes de l'aperçu d'impact (components/Impact/ImpactPreview.vue) */
import { formatDayWith } from './formatDay.js';
import { entryTypeOf } from './entryIcons.js';

/** « lun. 28 déc. 2026 » */
const day = (value) => formatDayWith(value, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
const plural = (value, word) => `${word}${value > 1 ? 's' : ''}`;

const DEMAND_TYPES = { substitution: 'remplacement', switch: 'permutation', hybrid: 'remplacement ou permutation' };

/** Ce qu'il advient de la demande : le mot et l'icône, la couleur ne portant rien seule */
const demandOutcome = ({ action, cascade }) => {
  if (action === 'convert') {
    return { label: 'Convertie au nouveau tour', icon: 'mdi-swap-horizontal', color: 'primary' };
  }
  if (action === 'withdraw') {
    return { label: "Retrait de l'accepteur", icon: 'mdi-account-arrow-left-outline', color: 'warning' };
  }
  if (cascade) return { label: 'Annulée car elle dépend d’une autre', icon: 'mdi-link-variant-off', color: 'error' };
  return { label: 'Annulée', icon: 'mdi-close-circle-outline', color: 'error' };
};

/** Pourquoi (changement de tour de service) : une cascade le dit déjà dans son intitulé */
const REASONS = {
  poster_shift_became_rest: 'la vacation proposée devient un repos',
  poster_shift_no_match: 'la vacation proposée est introuvable dans l’ancien tour',
  accepter_shift_became_rest: 'la vacation cédée par l’accepteur devient un repos',
  accepter_shift_no_match: 'la vacation cédée par l’accepteur est introuvable dans l’ancien tour',
  no_valid_switch_remaining: 'aucune vacation acceptée en échange ne reste travaillée',
  rotation_structure_mismatch: 'les deux tours n’ont pas le même nombre de jours',
  no_target_rotation: 'aucun tour de service avant ou après le changement',
};

/** Ce qu'il faut savoir en plus du sort de la demande */
const demandNotes = ({ reason, lostSwitches, becomesSubstitution }) => {
  const notes = REASONS[reason] ? [REASONS[reason]] : [];
  if (becomesSubstitution) notes.push('ne reste qu’en remplacement : plus d’échange possible');
  else if (lostSwitches) {
    notes.push(`${lostSwitches} ${plural(lostSwitches, 'vacation')} en échange ${plural(lostSwitches, 'retirée')}`);
  }
  return notes;
};

export const demandImpact = (demand) => {
  const { label, icon, color } = demandOutcome(demand);
  const dates = [day(demand.date)];
  if (demand.accepterDate && demand.accepterDate !== demand.date) dates.push(day(demand.accepterDate));

  const people = [`de ${demand.poster ?? '?'}`];
  people.push(demand.accepter ? `acceptée par ${demand.accepter}` : 'ouverte');

  return {
    id: demand.id,
    icon,
    color,
    title: `${label} : ${DEMAND_TYPES[demand.type] ?? 'demande'} du ${dates.join(' et du ')}`,
    subtitle: [...people, ...demandNotes(demand)].join(' · '),
    transfers: demand.transfers ?? [],
  };
};

export const transferTitle = ({ amount, sender, receiver }) =>
  `Transfert de ${amount} points de ${sender ?? '?'} vers ${receiver ?? '?'} annulé`;

/** Résumé chiffré d'un impact `{ demands, entries }` : seulement ce qui n'est pas vide */
export const impactCounts = ({ demands = [], entries = [] }) => {
  const transfers = demands.reduce((total, demand) => total + (demand.transfers?.length ?? 0), 0);
  return [
    { value: demands.length, icon: 'mdi-account-arrow-right-outline', label: plural(demands.length, 'demande') },
    { value: transfers, icon: 'mdi-cash-remove', label: `${plural(transfers, 'transfert')} de points` },
    {
      value: entries.length,
      icon: 'mdi-calendar-remove-outline',
      label: `${plural(entries.length, 'entrée')} de calendrier`,
    },
  ].filter((count) => count.value);
};

/** Modifications et ajustements d'horaires, par `subType` ; les affectations viennent d'entryIcons.js */
const ENTRY_KINDS = {
  substitution: { label: 'Remplacement', icon: 'mdi-account-switch-outline' },
  disp: { label: 'Dispo', icon: 'mdi-account-off-outline' },
  pres: { label: 'Présence', icon: 'mdi-account-check-outline' },
  vic: { label: 'VIC', icon: 'mdi-account-clock-outline' },
  variation: { label: 'Variante horaire', icon: 'mdi-clock-edit-outline' },
  mdda: { label: 'MDDA', icon: 'mdi-clock-plus-outline' },
  assignment_patch: { label: 'Horaires modifiés', icon: 'mdi-clock-plus-outline' },
};

export const entryImpact = (entry) => {
  const kind = ENTRY_KINDS[entry.subType] ?? entryTypeOf(entry.subType);
  return {
    id: entry.id,
    icon: kind?.icon ?? 'mdi-calendar-remove-outline',
    title: `${kind?.label ?? 'Entrée'} du ${day(entry.date)}`,
  };
};
