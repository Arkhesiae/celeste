// Les statuts et les types d'un ticket, tels que l'écran les écrit. Mêmes valeurs que le serveur (`TICKET_STATUSES`, `TICKET_TYPES`).

export const TICKET_STATUSES = [
  { value: 'new', label: 'A traiter', subtitle: 'Nouveau ticket', color: 'primary' },
  { value: 'in_progress', label: 'En cours', subtitle: 'En cours de traitement', color: 'secondary' },
  { value: 'done', label: 'Traité', subtitle: 'Demande traitée', color: 'done' },
  { value: 'closed', label: 'Fermé', subtitle: 'Fermé', color: 'onSurfaceVariant' },
];

/** Un statut inconnu s'affiche tel quel, dans la couleur neutre */
export const ticketStatus = (value) =>
  TICKET_STATUSES.find((status) => status.value === value) ?? { value, label: value, color: 'onSurfaceVariant' };

const TICKET_ICONS = { assistance: 'mdi-help-circle', review: 'mdi-bug' };

export const ticketIcon = (type) => TICKET_ICONS[type] ?? 'mdi-email';
