// Ce que la carte XP montre de chaque quête et de chaque niveau. Les quêtes et leurs points viennent du serveur
// (backend/config/onboarding.js) : une quête sans entrée ici n'est pas affichée. Ce dossier réunit tout ce que le front a du parcours.
import { parametersPath, profilePath } from '@/utils/profilePaths';

const planning = () => '/planning/calendar';
const demands = () => '/demand-page/demands';

/** Une quête à palier de demandes acceptées */
const feat = (title, count, icon) => ({
  title,
  description: `Acceptez ${count} demandes de collègues, au fil de vos disponibilités.`,
  icon,
  tag: `×${count}`,
  action: 'Voir les demandes',
  to: demands,
});

/** Une quête à palier de solde à atteindre en montant */
const hoard = (title, points, icon) => ({
  title,
  description: `Ayez un solde de ${points} points ou plus. Rendre service en rapporte.`,
  icon,
  tag: `+${points}`,
  action: 'Voir les demandes',
  to: demands,
});

/**
 * Le bouton d'une quête mène à la page `to(userId)`, ou nomme dans `event` la fenêtre à ouvrir. `tag` : ce que la tuile d'un palier
 * écrit à la place des XP.
 */
export const QUESTS = {
  avatar: {
    title: 'Créez votre personnage',
    description: 'Choisissez un avatar dans les paramètres de votre profil.',
    icon: 'mdi-face-man-shimmer',
    action: 'Choisir un avatar',
    to: parametersPath,
  },
  phone: {
    title: 'Branchez la radio',
    description: 'Ajoutez votre numéro de téléphone : vos collègues pourront vous joindre au sujet d’un remplacement.',
    icon: 'mdi-radio-handheld',
    action: 'Ajouter mon numéro',
    to: parametersPath,
  },
  team: {
    title: 'Rejoignez une guilde',
    description: 'Choisissez votre équipe : c’est elle qui donne votre planning.',
    icon: 'mdi-shield-account',
    action: 'Voir mes équipes',
    to: profilePath,
  },
  note: {
    title: 'Tenez votre journal de bord',
    description: 'Dans le calendrier, touchez un jour puis ajoutez-lui un commentaire.',
    icon: 'mdi-feather',
    action: 'Ouvrir le calendrier',
    to: planning,
  },
  entry: {
    title: 'Marquez la carte',
    description:
      'Dans le calendrier, touchez un jour puis le crayon de sa vacation : ajoutez une affectation (formation, bureau, congé…).',
    icon: 'mdi-map-marker-plus',
    action: 'Ouvrir le calendrier',
    to: planning,
  },
  variation: {
    title: 'Changez d’équipement',
    description:
      'Dans le calendrier, touchez un jour travaillé et choisissez la variante d’horaires de votre vacation.',
    icon: 'mdi-tune-variant',
    action: 'Ouvrir le calendrier',
    to: planning,
  },
  assistance: {
    title: 'Consultez le sage',
    description:
      'Écrivez à l’assistance (une question, un avis, un bug) avec l’adresse de votre compte. Les administrateurs reçoivent votre message. Une quête annexe : elle ne rapporte pas d’XP et n’est pas nécessaire au badge.',
    icon: 'mdi-lifebuoy',
    tag: 'Bonus',
    action: 'Contacter l’assistance',
    event: 'assistance',
  },
  demand: {
    title: 'Lancez un appel à l’aide',
    description:
      'Publiez une demande depuis un jour du calendrier. C’est une vraie demande, vos collègues peuvent y répondre : faites-le quand vous en avez besoin.',
    icon: 'mdi-bullhorn',
    action: 'Ouvrir le calendrier',
    to: planning,
  },
  accept: {
    title: 'Venez à la rescousse',
    description: 'Acceptez la demande d’un collègue. C’est un vrai engagement : choisissez un jour qui vous convient.',
    icon: 'mdi-shield-sword',
    action: 'Voir les demandes',
    to: demands,
  },
  transfer: {
    title: 'Partagez votre butin',
    description: 'Transférez des points à un collègue. Le transfert est réel et immédiat.',
    icon: 'mdi-treasure-chest',
    action: 'Transférer des points',
    event: 'transfer',
  },
  complete: {
    title: 'Mission accomplie',
    description:
      'Se débloque une fois passé le jour d’une demande acceptée : la vôtre, ou celle d’un collègue que vous avez assurée.',
    icon: 'mdi-flag-checkered',
    action: 'Suivre les demandes',
    to: demands,
  },
  swap: {
    title: 'Troc de grimoires',
    description: 'Se débloque une fois passé le jour d’une permutation : la vôtre, ou celle que vous avez acceptée.',
    icon: 'mdi-swap-horizontal-bold',
    action: 'Voir les demandes',
    to: demands,
  },
  guild: {
    title: 'Esprit de guilde',
    description: 'Que 3 collègues différents aient accepté une de vos demandes.',
    icon: 'mdi-account-group',
    action: 'Suivre les demandes',
    to: demands,
  },
  mercenary: {
    title: 'Mercenaire',
    description: 'Rejoignez une autre équipe en renfort, depuis votre profil.',
    icon: 'mdi-tent',
    action: 'Voir mes équipes',
    to: profilePath,
  },
  oracle: {
    title: 'Oracle',
    description: 'Publiez une demande au moins 30 jours avant son jour.',
    icon: 'mdi-crystal-ball',
    action: 'Ouvrir le calendrier',
    to: planning,
  },
  giveAndTake: {
    title: 'Donnant-donnant',
    description: 'Acceptez la demande d’un collègue, et qu’un collègue accepte une des vôtres.',
    icon: 'mdi-handshake',
    action: 'Voir les demandes',
    to: demands,
  },
  nightWatch: {
    title: 'Veilleur de nuit',
    description: 'Acceptez le remplacement d’un collègue sur un contrôle de nuit.',
    icon: 'mdi-owl',
    action: 'Voir les demandes',
    to: demands,
  },
  weekend: {
    title: 'Gardien du week-end',
    description: 'Acceptez 3 remplacements un samedi ou un dimanche.',
    icon: 'mdi-calendar-weekend',
    action: 'Voir les demandes',
    to: demands,
  },
  companion: {
    title: 'Compagnon de route',
    description: 'Acceptez les demandes de 5 collègues différents.',
    icon: 'mdi-account-heart',
    action: 'Voir les demandes',
    to: demands,
  },
  lastMinute: {
    title: 'À la rescousse in extremis',
    description: 'Acceptez une demande moins de 48 heures avant le début de la vacation.',
    icon: 'mdi-timer-sand',
    action: 'Voir les demandes',
    to: demands,
  },
  cancel: {
    title: 'Repli stratégique',
    description:
      'Une de vos demandes a été annulée. Un imprévu : cette quête ne rapporte pas d’XP et n’est pas nécessaire au badge.',
    icon: 'mdi-undo-variant',
    tag: 'Bonus',
    action: 'Suivre les demandes',
    to: demands,
  },
  withdraw: {
    title: 'Changement de cap',
    description:
      'Un désistement de votre part sur une demande acceptée. Un imprévu : cette quête ne rapporte pas d’XP et n’est pas nécessaire au badge.',
    icon: 'mdi-exit-run',
    tag: 'Bonus',
    action: 'Suivre les demandes',
    to: demands,
  },
  accept5: feat('Renfort fidèle', 5, 'mdi-medal-outline'),
  accept10: feat('Chevalier du planning', 10, 'mdi-medal'),
  accept25: feat('Champion de l’entraide', 25, 'mdi-trophy-variant'),
  accept50: feat('Sauveur légendaire', 50, 'mdi-trophy-award'),
  pointsFloor: {
    title: 'Au fond du donjon',
    description: 'Descendez à −40 points, le solde le plus bas autorisé.',
    icon: 'mdi-skull-outline',
    tag: '−40',
    action: 'Transférer des points',
    event: 'transfer',
  },
  points20: hoard('Premières pièces', 20, 'mdi-circle-multiple'),
  points40: hoard('Bourse bien garnie', 40, 'mdi-sack'),
  points80: hoard('Coffre rempli', 80, 'mdi-gold'),
  points100: hoard('Trésor du dragon', 100, 'mdi-diamond-stone'),
  christmas: {
    title: 'Nuit de Noël',
    description:
      'Acceptez un remplacement dont la vacation empiète sur la nuit du 24 au 25 décembre (de 18 h à 6 h). Une quête de saison : elle ne rapporte pas d’XP et n’est pas nécessaire au badge.',
    icon: 'mdi-pine-tree',
    tag: '24/12',
    action: 'Voir les demandes',
    to: demands,
  },
  newYearsEve: {
    title: 'Nuit de la Saint-Sylvestre',
    description:
      'Acceptez un remplacement dont la vacation empiète sur la nuit du 31 décembre au 1er janvier (de 18 h à 6 h). Une quête de saison : elle ne rapporte pas d’XP et n’est pas nécessaire au badge.',
    icon: 'mdi-firework',
    tag: '31/12',
    action: 'Voir les demandes',
    to: demands,
  },
  bastilleDay: {
    title: 'Nuit du 14 juillet',
    description:
      'Acceptez un remplacement dont la vacation empiète sur la nuit du 14 au 15 juillet (de 18 h à 6 h). Une quête de saison : elle ne rapporte pas d’XP et n’est pas nécessaire au badge.',
    icon: 'mdi-party-popper',
    tag: '14/07',
    action: 'Voir les demandes',
    to: demands,
  },
  mayDay: {
    title: 'Brin de muguet',
    description:
      'Acceptez un remplacement dont la vacation commence le 1er mai. Une quête de saison : elle ne rapporte pas d’XP et n’est pas nécessaire au badge.',
    icon: 'mdi-flower',
    tag: '01/05',
    action: 'Voir les demandes',
    to: demands,
  },
};

/** Les chapitres de la carte, dans l'ordre conseillé, et leurs quêtes */
export const CHAPTERS = [
  {
    id: 'start',
    title: 'Prise en main',
    icon: 'mdi-gamepad-variant',
    quests: ['avatar', 'phone', 'team', 'note', 'entry', 'variation'],
  },
  {
    id: 'missions',
    title: 'Missions',
    icon: 'mdi-sword-cross',
    quests: ['demand', 'accept', 'transfer', 'complete', 'swap', 'guild', 'mercenary', 'oracle', 'giveAndTake'],
  },
  {
    id: 'feats',
    title: 'Exploits',
    icon: 'mdi-trophy-variant',
    quests: ['accept5', 'accept10', 'accept25', 'accept50', 'nightWatch', 'weekend', 'companion', 'lastMinute'],
  },
  {
    id: 'loot',
    title: 'Butin',
    icon: 'mdi-treasure-chest',
    quests: ['pointsFloor', 'points20', 'points40', 'points80', 'points100'],
  },
  { id: 'side', title: 'Annexes', icon: 'mdi-sign-direction', quests: ['assistance'] },
  { id: 'setbacks', title: 'Imprévus', icon: 'mdi-weather-lightning', quests: ['cancel', 'withdraw'] },
  {
    id: 'season',
    title: 'Fêtes',
    icon: 'mdi-snowflake',
    quests: ['christmas', 'newYearsEve', 'bastilleDay', 'mayDay'],
  },
];

/** Du plus bas au plus haut ; `from` : XP à partir desquels le niveau est atteint ; `metal` : sa matière (metals.js) */
export const LEVELS = [
  { from: 0, metal: 'iron', name: 'Recrue', icon: 'mdi-seed' },
  { from: 250, metal: 'bronze', name: 'Remplaçant éclaireur', icon: 'mdi-compass' },
  { from: 650, metal: 'silver', name: 'Equipier remplaçant', icon: 'mdi-shield-star' },
  { from: 1350, metal: 'gold', name: 'Remplaçant héros', icon: 'mdi-sword' },
  { from: 2550, metal: 'platinum', name: 'Champion du rempla', icon: 'mdi-shield-crown' },
  { from: 4250, metal: 'diamond', prismatic: true, name: 'Remplaçant légendaire', icon: 'mdi-crown' },
];

/** `{ number, name, icon, next }` ; `next` : le niveau suivant, ou `null` au dernier */
export function levelOf(xp) {
  const index = LEVELS.findLastIndex((level) => xp >= level.from);
  return { number: index + 1, ...LEVELS[index], next: LEVELS[index + 1] ?? null };
}
