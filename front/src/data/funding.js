// Coûts, dépenses et campagnes de financement du site : un contenu fixe, saisi à la main.
export const FIXED_COSTS = [
  {
    nom: 'Domaine',
    description: 'Attribution du nom de domaine',
    cout: 10,
    icon: 'mdi-web',
    color: 'primary',
  },
  {
    nom: 'Licences logicielles',
    description: 'Coût initial licence logiciel',
    cout: 100,
    icon: 'mdi-license',
    color: 'secondary',
  },
];

export const RECURRING_COSTS = [
  {
    nom: 'Hébergement serveur',
    description: 'Serveur dédié',
    cout: 6,
    periodicite: 'mois',
    icon: 'mdi-server-network',
    color: 'primary',
  },
  {
    nom: 'Base de données',
    description: 'Hébergement et maintenance de la base de données',
    cout: 3,
    periodicite: 'mois',
    icon: 'mdi-database',
    color: 'secondary',
  },
  {
    nom: 'Nom de domaine',
    description: 'Renouvellement annuel du nom de domaine',
    cout: 8,
    periodicite: 'annuel',
    icon: 'mdi-cloud',
    color: 'info',
  },
  {
    nom: 'Développement agent IA',
    description: "Utilisation d'un agent IA jusqu'à janvier 2026",
    cout: 15,
    periodicite: 'mois',
    icon: 'mdi-robot',
    color: 'success',
  },
  {
    nom: 'Sauvegarde automatique',
    description: 'Système de sauvegarde cloud sécurisé',
    cout: 0,
    periodicite: 'mois',
    icon: 'mdi-backup-restore',
    color: 'warning',
  },
  {
    nom: 'Envoi de mail',
    description: 'Envoi de mail',
    cout: 6,
    periodicite: 'mois',
    icon: 'mdi-email',
    color: 'error',
  },
];

export const BUDGET_EVOLUTION = [
  {
    date: '2025-04-30',
    montant: 266,
    description: 'Campagne initiale',
    active: true,
  },
];

// Les catégories des dépenses (clé `categorie` de chaque ligne)
export const EXPENSE_CATEGORIES = {
  hosting: { label: 'Hébergement', icon: 'mdi-server-network' },
  domain: { label: 'Nom de domaine', icon: 'mdi-web' },
  ai: { label: 'Outils d’IA', icon: 'mdi-robot' },
  mail: { label: 'E-mails', icon: 'mdi-email' },
};

export const EXPENSES = [
  {
    date: '2025-06-04',
    montant: 1.45,
    categorie: 'hosting',
    description: 'Mise en service Hetzner',
  },
  {
    date: '2025-08-04',
    montant: 9.1,
    categorie: 'hosting',
    description: 'Hebergement Juillet-Août',
  },
  {
    date: '2025-10-03',
    montant: 9.1,
    categorie: 'hosting',
    description: 'Hebergement Septembre-Octobre',
  },
  {
    date: '2025-12-03',
    montant: 9.1,
    categorie: 'hosting',
    description: 'Hebergement Novembre-Décembre',
  },
  {
    date: '2025-05-26',
    montant: 18.7,
    categorie: 'domain',
    description: 'Allocation nom de domaine',
  },
  {
    date: '2025-06-11',
    montant: 17.59,
    categorie: 'ai',
    description: 'Utilisation Cursor AI Juin',
  },
  {
    date: '2025-07-11',
    montant: 17.12,
    categorie: 'ai',
    description: 'Utilisation Cursor AI Juillet',
  },
  {
    date: '2025-08-11',
    montant: 17.2,
    categorie: 'ai',
    description: 'Utilisation Cursor AI Aout',
  },
  {
    date: '2025-09-11',
    montant: 17.25,
    categorie: 'ai',
    description: 'Utilisation Cursor AI Septembre',
  },
  {
    date: '2025-10-11',
    montant: 17.25,
    categorie: 'ai',
    description: 'Utilisation Cursor AI Octobre',
  },
  {
    date: '2025-11-11',
    montant: 17.35,
    categorie: 'ai',
    description: 'Utilisation Cursor AI Novembre',
  },
  {
    date: '2025-12-11',
    montant: 17.22,
    categorie: 'ai',
    description: 'Utilisation Cursor AI Decembre',
  },
  {
    date: '2026-01-11',
    montant: 20.62,
    categorie: 'ai',
    description: 'Utilisation Cursor AI Janvier',
  },
  {
    date: '2025-12-03',
    montant: 2.08,
    categorie: 'mail',
    description: 'Service clouds AWS (mails) décembre',
  },
  {
    date: '2025-11-03',
    montant: 2.12,
    categorie: 'mail',
    description: 'Service clouds AWS (mails) novembre',
  },
  {
    date: '2025-10-03',
    montant: 2.39,
    categorie: 'mail',
    description: 'Service clouds AWS (mails) octobre',
  },
  {
    date: '2025-09-03',
    montant: 0.12,
    categorie: 'mail',
    description: 'Service clouds AWS (mails) septembre',
  },
  {
    date: '2026-01-03',
    montant: 1.88,
    categorie: 'mail',
    description: 'Service clouds AWS (mails) janvier',
  },
];
