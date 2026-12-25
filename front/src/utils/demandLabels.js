// Le type et le statut d'une demande, tels que l'écran les écrit (libellé, icônes, couleur) : un seul endroit.

export const DEMAND_TYPES = {
  substitution: { label: 'Remplacement', icons: ['mdi-account-arrow-left-outline'] },
  switch: { label: 'Permutation', icons: ['mdi-swap-horizontal'] },
  hybrid: { label: 'Remplacement ou permutation', icons: ['mdi-account-arrow-left-outline', 'mdi-swap-horizontal'] },
};

export const DEMAND_STATUSES = {
  open: { label: 'Ouverte', color: 'primary' },
  accepted: { label: 'Acceptée', color: 'success' },
  completed: { label: 'Terminée', color: 'info' },
  cancelled: { label: 'Annulée', color: 'error' },
  'system-cancelled': { label: 'Annulée par le système', color: 'error' },
  expired: { label: 'Expirée', color: 'warning' },
};
