// Le nom d'une personne (`{ name, lastName }`) tel que l'écran l'écrit. Un champ absent est ignoré : jamais de « undefined » à l'écran.

/** « Prénom NOM », ou '' sans compte */
export const fullName = (user) => [user?.name, user?.lastName?.toUpperCase()].filter(Boolean).join(' ');

/** « Prénom N. M. » (une initiale par mot du nom), pour les petites places ; '' sans compte */
export const shortName = (user) => {
  const initials = (user?.lastName ?? '')
    .split(' ')
    .filter(Boolean)
    .map((word) => `${word[0]}.`);
  return [user?.name, ...initials].filter(Boolean).join(' ');
};
