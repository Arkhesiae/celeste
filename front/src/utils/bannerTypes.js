/** Les types de bannière : libellé, icône et couleur du thème, partagés par le tableau de bord et la page d'administration */
export const BANNER_TYPES = [
  { value: 'info', label: 'Information', icon: 'mdi-information-outline', color: 'info' },
  { value: 'warning', label: 'Avertissement', icon: 'mdi-alert-outline', color: 'warning' },
  { value: 'maintenance', label: 'Maintenance', icon: 'mdi-tools', color: 'error' },
  { value: 'update', label: 'Mise à jour', icon: 'mdi-update', color: 'success' },
];

/** Le type d'une bannière ; un type inconnu s'affiche comme une information */
export const bannerType = (value) => BANNER_TYPES.find((type) => type.value === value) ?? BANNER_TYPES[0];
