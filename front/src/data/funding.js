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

// Les coûts récurrents sont les moyennes de ce qui a réellement été payé (voir EXPENSES) : mois écoulés depuis la première facture pour le serveur, l'agent IA et les e-mails.
export const RECURRING_COSTS = [
  {
    nom: 'Hébergement serveur',
    description: 'Serveur Hetzner : moyenne mensuelle des factures payées',
    cout: 4.99,
    periodicite: 'mois',
    icon: 'mdi-server-network',
    color: 'primary',
  },
  {
    nom: 'Base de données',
    description: 'Hébergée sur le même serveur : aucun coût à part',
    cout: 0,
    periodicite: 'mois',
    icon: 'mdi-database',
    color: 'secondary',
  },
  {
    nom: 'Nom de domaine',
    description: 'Nom de domaine : montant payé pour une année',
    cout: 18.7,
    periodicite: 'annuel',
    icon: 'mdi-cloud',
    color: 'info',
  },
  {
    nom: 'Développement agent IA',
    description: 'Agent IA (Cursor, puis Claude) : moyenne mensuelle, mois non payés compris',
    cout: 9.34,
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
    description: 'AWS : moyenne mensuelle des factures payées',
    cout: 3.36,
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
    date: '2026-02-01',
    montant: 9.1,
    categorie: 'hosting',
    description: 'Hébergement Janvier-Février',
  },
  {
    date: '2026-05-01',
    montant: 15.09,
    categorie: 'hosting',
    description: 'Hébergement Mars-Avril',
  },
  {
    date: '2026-07-01',
    montant: 11.98,
    categorie: 'hosting',
    description: 'Hébergement Mai-Juin',
  },
  {
    date: '2026-09-01',
    montant: 11.98,
    categorie: 'hosting',
    description: 'Hébergement Juillet-Août',
  },
  {
    date: '2026-10-09',
    montant: 5.99,
    categorie: 'hosting',
    description: 'Hébergement Septembre-Octobre',
  },
  {
    date: '2026-12-09',
    montant: 11.98,
    categorie: 'hosting',
    description: 'Hébergement Novembre-Décembre',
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
    montant: 17.09,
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
    date: '2026-11-02',
    montant: 18,
    categorie: 'ai',
    description: 'Utilisation Claude (Anthropic) Novembre',
  },
  {
    date: '2026-12-02',
    montant: 18,
    categorie: 'ai',
    description: 'Utilisation Claude (Anthropic) Décembre',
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
    date: '2026-01-05',
    montant: 1.88,
    categorie: 'mail',
    description: 'Service clouds AWS (mails) janvier',
  },
  {
    date: '2026-02-19',
    montant: 3.01,
    categorie: 'mail',
    description: 'Service clouds AWS (mails) février',
  },
  {
    date: '2026-03-03',
    montant: 4.12,
    categorie: 'mail',
    description: 'Service clouds AWS (mails) mars',
  },
  {
    date: '2026-04-07',
    montant: 5.79,
    categorie: 'mail',
    description: 'Service clouds AWS (mails) avril',
  },
  {
    date: '2026-05-04',
    montant: 5.54,
    categorie: 'mail',
    description: 'Service clouds AWS (mails) mai',
  },
  {
    date: '2026-06-03',
    montant: 4.14,
    categorie: 'mail',
    description: 'Service clouds AWS (mails) juin',
  },
  {
    date: '2026-07-03',
    montant: 3.66,
    categorie: 'mail',
    description: 'Service clouds AWS (mails) juillet',
  },
  {
    date: '2026-08-03',
    montant: 3.14,
    categorie: 'mail',
    description: 'Service clouds AWS (mails) août',
  },
  {
    date: '2026-09-03',
    montant: 3.8,
    categorie: 'mail',
    description: 'Service clouds AWS (mails) septembre',
  },
  {
    date: '2026-10-05',
    montant: 4.6,
    categorie: 'mail',
    description: 'Service clouds AWS (mails) octobre',
  },
  {
    date: '2026-11-03',
    montant: 4.24,
    categorie: 'mail',
    description: 'Service clouds AWS (mails) novembre',
  },
  {
    date: '2026-12-03',
    montant: 3.08,
    categorie: 'mail',
    description: 'Service clouds AWS (mails) décembre',
  },
];
