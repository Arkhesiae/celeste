// Les notes de version, de la plus récente à la plus ancienne. Un contenu fixe : un simple module, plus un store Pinia.
export const PATCH_NOTES = [
  {
    id: '1.2.1',
    version: 'v1.2.1',
    // Date prévue, à corriger le jour de la sortie (le statut « à venir » en dépend)
    releaseDate: '31/12/2026',
    description:
      "Une version corrective : des messages d'erreur qui donnent la vraie raison, des dates justes partout et plus de page blanche.",
    improvements: [
      {
        title: "Messages d'erreur plus précis",
        description:
          "Quand une action est refusée, le message donne la raison exacte (par exemple « Cette adresse email est déjà utilisée ») au lieu d'une phrase générale. Il reste aussi affiché plus longtemps.",
      },
      {
        title: 'Envoi des nouvelles demandes par étapes',
        description:
          "L'e-mail d'une nouvelle demande part d'abord vers les personnes qui ont le moins de points, puis vers les autres par vagues de 15 minutes. L'administrateur du centre peut changer ce réglage.",
      },
      {
        title: 'Dates harmonisées',
        description: "Les dates sont écrites de la même façon sur toutes les pages de l'application.",
      },
      {
        title: 'Bonne année !',
        description: 'La carte de dons vous souhaite une bonne année 2027 pendant toute la campagne de janvier.',
      },
    ],
    bugFixes: [
      {
        title: 'Page blanche',
        description:
          "Une adresse inconnue ou incomplète mène à l'accueil ou à la première page de la section, au lieu d'une page vide.",
      },
      {
        title: 'Jour affiché après minuit',
        description:
          "« Aujourd'hui » est partout le jour de votre centre. Plusieurs écrans restaient sur la veille jusqu'à 1 h ou 2 h du matin, ou suivaient le fuseau de l'appareil.",
      },
      {
        title: "Changements d'heure",
        description:
          "Le graphique d'une demande et la durée d'un renfort sont justes les jours de passage à l'heure d'été ou d'hiver.",
      },
      {
        title: "Fin d'affichage des bannières",
        description: "Modifier une bannière n'avance plus sa date de fin d'une ou deux heures.",
      },
      {
        title: 'Erreurs passées sous silence',
        description:
          "Un échec est maintenant signalé pour la date de naissance, le statut d'un ticket et la lecture d'une bannière.",
      },
      {
        title: "Règles d'un centre",
        description: "Une réinitialisation refusée n'affiche plus « Règle réinitialisée ».",
      },
    ],
    technicalNotes: [
      {
        title: 'Nettoyage du code',
        description:
          "Une seule gestion des erreurs pour tout le site, une seule façon de lire et d'écrire les dates, et du code devenu inutile supprimé.",
      },
    ],
    links: [],
  },
  {
    id: '1.2.0',
    version: 'v1.2',
    releaseDate: '25/12/2026',
    description:
      'Une version de fiabilité : des messages visibles sur toutes les pages, des demandes plus sûres, une sécurité renforcée et un grand ménage dans le code.',
    improvements: [
      {
        title: 'Messages plus clairs',
        description:
          "Une erreur s'affiche maintenant en rouge avec une icône d'alerte et ne ressemble plus à une réussite. Les messages apparaissent aussi sur les pages avec une flèche de retour (paramètres, utilisateurs, tours de service, assistance), où ils restaient invisibles.",
      },
      {
        title: 'Parcours de découverte facultatif',
        description:
          'La carte du parcours peut être masquée depuis les paramètres. Votre progression continue de compter.',
      },
      {
        title: 'Cartes de demandes harmonisées',
        description:
          "Toutes les cartes affichent les mêmes informations : les points réels d'une permutation et le nom de la variante choisie.",
      },
      {
        title: 'Carte de dons',
        description:
          "Le bon IBAN remplace celui d'exemple. La carte précise qu'un don n'est pas obligatoire et qu'aucun montant n'est attendu, avec un lien vers la page du financement.",
      },
    ],
    bugFixes: [
      {
        title: 'Se désister de la bonne demande',
        description:
          'Depuis le calendrier, avec plusieurs demandes le même jour, « Se désister » et « Annuler ma dernière demande » pouvaient agir sur une autre demande que la plus récente.',
      },
      {
        title: 'Permutation acceptée comme un remplacement',
        description: 'Une demande qui ne propose que des permutations ne peut plus être acceptée en remplacement.',
      },
      {
        title: "Modification de l'avatar",
        description:
          "Un envoi refusé (fichier trop volumineux, ou qui n'est pas une image) est signalé et conserve la photo actuelle. L'envoi fonctionne aussi après une longue période sans activité.",
      },
      {
        title: "Copie de l'adresse e-mail",
        description:
          "Dans le détail d'une demande, le bouton de copie de la personne qui a accepté copie bien son adresse, et non celle de l'auteur.",
      },
      {
        title: "Horaires d'un tour de service",
        description: "Le sélecteur d'heure s'ouvre sur l'heure déjà choisie au lieu d'être vide.",
      },
      {
        title: 'Adresses e-mail acceptées',
        description: 'Les adresses contenant un « + » sont acceptées à la création du compte.',
      },
    ],
    technicalNotes: [
      {
        title: 'Sécurité',
        description:
          "Contrôles renforcés sur les routes publiques et sur les droits des administrateurs de centre. Changer de mot de passe demande l'actuel et ferme les autres sessions du compte ; une réinitialisation les ferme toutes.",
      },
      {
        title: 'Dépendances à jour',
        description:
          'Les alertes de sécurité critiques des bibliothèques sont corrigées, et celles qui ne servaient plus sont retirées.',
      },
      {
        title: 'Code harmonisé',
        description:
          'Code mort et doublons supprimés, une seule mise en forme pour tout le projet, et des vérifications automatiques plus strictes.',
      },
      {
        title: 'Migration des cycles des équipes',
        description:
          "Le script de migration vérifie maintenant chaque longueur de tour de service utilisée par le centre et garde l'ancre déjà posée : il ne peut plus modifier un planning passé.",
      },
    ],
    links: [],
  },
  {
    id: '1.1.0',
    version: 'v1.1',
    releaseDate: '22/12/2026',
    status: 'stable',
    description:
      "Une version d'entretien, juste après la 1.0 : une correction dans l'historique des points et la fin de la migration des dates.",
    bugFixes: [
      {
        title: 'Historique des points',
        description:
          "Un transfert reçu d'une personne dont le compte a été supprimé n'empêche plus l'historique de s'afficher : il apparaît au nom de « Compte supprimé ».",
      },
    ],
    technicalNotes: [
      {
        title: 'Fin de la migration des dates',
        description:
          "Les jours des demandes, des équipes, des tours de service et les dates de naissance ne sont plus enregistrés qu'au format AAAA-MM-JJ. Les anciens champs ne sont plus lus ni écrits, et un script les retire de la base.",
      },
      {
        title: 'Nettoyage du code',
        description: 'Fonctions de dates devenues inutiles et scripts de mise à niveau vers la 1.0 supprimés.',
      },
      {
        title: 'Déploiement simplifié',
        description:
          'Un seul fichier Docker Compose et un seul fichier de réglages en production ; la base de données redémarre toute seule.',
      },
    ],
    links: [],
  },
  {
    id: '1.0.0',
    version: 'v1.0',
    releaseDate: '21/12/2026',
    status: 'stable',
    description:
      'Première version 1.0, une refonte complète : planning recalculé à partir des tours de service, demandes plus sûres et plus claires, contrôle des règles de repos, parcours XP, statistiques, nouvelle navigation et nouvelle identité visuelle.',
    improvements: [
      {
        title: 'Nouveau logo, nouvelle identité',
        description:
          "Un nouveau logo (barre d'application, favicon, écran de chargement), une icône dédiée aux points et une nouvelle phrase d'accueil : « Une pointe de magie sur vos remplas ».",
      },
      {
        title: 'Planning calculé à partir des tours de service',
        description:
          "Les vacations ne sont plus saisies jour par jour : elles se calculent depuis le tour de service en vigueur et la position de chaque équipe dans le cycle. Les variantes, VIC, disponibilités, renforts et remplacements s'y superposent, et l'historique d'une journée se lit étape par étape.",
      },
      {
        title: 'Demandes de remplacement et de permutation repensées',
        description:
          "Un seul mot, « demande », pour les remplacements, les permutations et les demandes hybrides. Le formulaire passe en trois étapes avec un récapitulatif, une animation de publication et un écran de résultat. Les points d'un remplacement partent des points de la vacation, choisis avec un curseur.",
      },
      {
        title: "Demandes enchaînées et avertissements à l'acceptation",
        description:
          "Avant d'accepter, l'application prévient d'un repos insuffisant, d'un solde de points élevé, d'une journée déjà travaillée ou d'une affectation qui sera désactivée. Si une demande dont une autre dépend est annulée, la dépendante l'est aussi, et chacun en est informé.",
      },
      {
        title: 'Contrôle des règles de repos et de charge',
        description:
          'Sous le calendrier, des tuiles listent les anomalies du mois : repos de 11 h non respecté, semaine sans 35 h de repos continu ou de plus de 48 h, plus de 5 jours consécutifs, règles propres aux nuits. Choisir une tuile met en évidence les jours concernés. Une tuile « 7 jours » détaille chaque fenêtre, aussi sur le tableau de bord.',
      },
      {
        title: 'Calendrier plus lisible et plus riche',
        description:
          'Pastilles par type de jour, balayage entre les mois sur mobile, affectations (formation, bureau, congé…) avec commentaire, et notes de journée libres qui survivent aux changements de planning.',
      },
      {
        title: "Grille d'équipe",
        description:
          "Une vue membres × jours (6, 12 ou 24 jours) qui n'affiche que ce qui s'écarte de la vacation habituelle de l'équipe : remplacements, permutations, variantes, absences. Les commentaires de journée y apparaissent et sont visibles par les membres du centre.",
      },
      {
        title: 'Équipes et tours de service mieux protégés',
        description:
          "Choix de la position d'une équipe dans le cycle par tuiles, activation et retrait d'un tour de service avec un aperçu détaillé de ce qui sera annulé ou converti, suppression d'équipe avec confirmation, et alertes quand le nombre d'équipes ne correspond pas au tour.",
      },
      {
        title: 'Comptes et centres',
        description:
          "Désactivation et réactivation d'un compte, suppression définitive par l'administrateur principal, demande de changement de centre depuis les paramètres et validation par l'administrateur du centre d'arrivée.",
      },
      {
        title: 'Points : solde, historique et prévision',
        description:
          "La carte de points affiche un graphique du solde (passé, estimation, plancher) avec des bulles animées. À la publication d'une demande, une prévision prévient si le solde risque de passer sous le minimum, et refuse la demande si c'est certain.",
      },
      {
        title: 'Nouveau tableau de bord',
        description:
          'Carte des centres, calendrier des demandes en carte de chaleur, statistiques du centre (taux de réussite, activité sur 6 mois, podium des remplaçants), points par jour du tour en cours et bannières publiées par les administrateurs.',
      },
      {
        title: 'Parcours XP (expérimental)',
        description:
          'Une carte en haut du tableau de bord et du profil vous guide : profil, première demande, première acceptation, transferts, entraide, paliers de points et quêtes de saison. Six niveaux, du fer au diamant, de « Remplaçant recrue » à « Remplaçant légende », affichés à côté de votre nom et, si vous le souhaitez, en cadre autour de votre avatar.',
      },
      {
        title: 'Vos chiffres sur le profil',
        description:
          'Remplacements repris, réussite de vos demandes, rang dans le centre, activité par mois et points reçus ou versés.',
      },
      {
        title: 'Financement',
        description:
          'La page de financement reprend le style du tableau de bord : budget, coût par utilisateur, évolution du budget, dépenses filtrables par année ou par mois avec leur répartition, et détail des coûts. Une carte de campagne de dons apparaît sur le tableau de bord.',
      },
      {
        title: 'Navigation et design',
        description:
          'Interface Material 3 (Vuetify 4), police Google Sans pour les titres et la navigation, navigation par onglets qui se souvient de la page où vous étiez, retour de position de défilement, mêmes filtres, tri et recherche sur toutes les listes, illustrations et animations discrètes, thème clair et sombre harmonisés.',
      },
      {
        title: 'E-mails refaits',
        description:
          "Nouveaux modèles aux couleurs du site, coordonnées du collègue dans chaque e-mail de demande, rappel la veille d'un remplacement, e-mails d'annulation, de désistement, de changement de tour, de transfert de centre et de mouvements de points.",
      },
      {
        title: 'Assistance',
        description:
          "Plus de choix d'administrateur : votre message part aux administrateurs du centre choisi et à l'administrateur principal, avec un accusé de réception.",
      },
    ],
    bugFixes: [
      {
        title: 'Jours et fuseaux horaires',
        description:
          "Le « jour » d'une demande, d'un rappel ou d'une activation de tour est désormais celui du centre, et non celui du serveur : plus de décalage autour de minuit.",
      },
      {
        title: 'Calcul du repos de 35 h et des règles de nuit',
        description:
          'Corrections du repos hebdomadaire, des journées VIC et des variantes dans les règles de repos et de charge. Les affectations travaillées (formation, bureau, stage…) comptent désormais comme du travail.',
      },
      {
        title: 'Demandes passées',
        description:
          'Une demande dont le jour est passé ne peut plus être publiée, acceptée, annulée ni abandonnée, et se clôt toute seule.',
      },
      {
        title: 'Permutations et variantes',
        description:
          "Une permutation s'affiche avec les vacations échangées, une demande hybride acceptée en remplacement retrouve son icône, et la variante choisie est reprise dans le formulaire.",
      },
      {
        title: 'Tours de service incohérents',
        description:
          "Les vacations acceptées en échange suivent maintenant un changement de tour, une même activation ne peut plus être posée deux fois à la même date, et l'ajout d'une date passée est refusé.",
      },
      {
        title: 'Connexion et chargement',
        description:
          "Un compte sans centre, une session expirée ou un échec de lecture au démarrage ne laissent plus l'écran de chargement bloqué ni ne déconnectent à tort.",
      },
      {
        title: 'Points',
        description:
          'Les transferts de points sont exécutés une seule fois et le solde ne se perd plus lorsque deux mouvements se croisent.',
      },
      {
        title: 'Avatars et comptes',
        description:
          'Les anciennes photos de profil orphelines sont nettoyées, et un compte désactivé est refusé immédiatement.',
      },
    ],
    technicalNotes: [
      {
        title: 'Migration vers Vuetify 4 et Pinia Colada',
        description:
          "Les données du serveur passent par un cache de requêtes (une requête par domaine) au lieu de 13 stores : moins d'appels, relectures automatiques après chaque modification, fin de session propre.",
      },
      {
        title: 'Dates avec Temporal',
        description:
          'Les calculs de jours et de fuseaux utilisent Temporal. Les jours sont stockés en clés AAAA-MM-JJ (champs jumeaux et script de migration fournis).',
      },
      {
        title: 'Backend restructuré',
        description:
          "Découpage en routes, contrôleurs, services et modèles, gestion d'erreurs unique, constantes centralisées, accès contrôlé par centre sur chaque route, état du compte vérifié à chaque requête.",
      },
      {
        title: 'Sécurité',
        description:
          "Identifiants retirés de l'historique du dépôt et renouvelés, contrôle d'accès par centre sur toutes les ressources, routes publiques limitées au strict nécessaire.",
      },
      {
        title: 'Qualité du code',
        description:
          'ESLint et Prettier en place, composants et utilitaires inutilisés supprimés, icônes réduites aux seules utilisées, et 300 tests automatisés côté serveur (règles de repos, compatibilité, rotations, comptes, points, e-mails).',
      },
      {
        title: 'Documentation',
        description: "CLAUDE.md, feuille de route, liste des problèmes connus et études d'architecture mises à jour.",
      },
    ],
    links: [],
  },
  {
    id: '0.202601.1',
    version: 'alpha-202601.1',
    releaseDate: '25/01/2026',
    status: 'stable',
    description:
      "Version majeure marquante avec l'introduction du panel de règles, des améliorations de l'interface mobile et une refactorisation globale du code.",
    improvements: [
      {
        title: 'Panel de gestion des règles',
        description:
          "Ajout d'un panneau pour les administrateurs permettant de gérer les règles de fonctionnement et l'option de transparence.",
      },
      {
        title: "Optimisation de l'interface mobile",
        description:
          "Ajout de badges de notification, d'infobulles et refonte du menu mobile pour une meilleure ergonomie.",
      },
      {
        title: 'Nouveau système de gestion des vacances',
        description:
          "Introduction du composant Vacation subCard et amélioration de l'affichage des périodes de congés.",
      },
      {
        title: 'Alertes profil utilisateur',
        description:
          "Ajout d'un badge d'avertissement si le numéro de téléphone n'est pas renseigné, facilitant la complétion des profils.",
      },
      {
        title: 'Clarté des demandes',
        description: 'Renommage et restructuration des catégories de demandes pour une navigation plus intuitive.',
      },
    ],
    bugFixes: [
      {
        title: 'Correction des cartes de demandes',
        description:
          "Résolution du bug affichant des informations utilisateur erronées dans OwnDemandCard lors de l'acceptation d'une demande.",
      },
      {
        title: "Stabilité de l'administration",
        description:
          'Plusieurs correctifs appliqués à la section administration pour améliorer la fiabilité des outils de gestion.',
      },
      {
        title: 'Fiabilité des e-mails',
        description:
          'Correction du mode test des e-mails pour garantir que les notifications réelles ne sont pas perturbées.',
      },
      {
        title: "Transitions d'équipe",
        description:
          "Correction de la mise à jour des noms d'équipes lors des changements effectués via le dialogue teamcard.",
      },
    ],
    technicalNotes: [
      {
        title: 'Refactorisation et Qualité du code',
        description:
          "Nettoyage massif de la syntaxe et application systématique des règles de linting sur l'ensemble du codebase.",
      },
      {
        title: 'Maintenance des dépendances',
        description:
          'Mise à jour globale des dépendances (dotenv, vite, etc.) pour assurer la sécurité et les performances.',
      },
      {
        title: 'Documentation développeur',
        description: "Ajout d'un fichier CONTRIBUTING.md pour faciliter l'onboarding des nouveaux contributeurs.",
      },
    ],
  },
  {
    id: '0.202509.3',
    version: 'alpha-202509.3',
    releaseDate: '15/09/2025',
    status: 'stable',
    description:
      'Version avec des améliorations majeures du système de substitution, sécurisation de la base de données et optimisations techniques.',
    improvements: [
      {
        title: 'Amélioration du système de switchs',
        description:
          "Ajout de la fonction getCompatibleSwitches pour récupérer les jours compatibles lors des demandes de substitution, améliorant ainsi l'expérience utilisateur.",
      },
      {
        title: 'Refactorisation du contrôleur de connexion',
        description:
          'Restructuration de la réponse JSON en un objet userData pour une meilleure organisation des données utilisateur.',
      },
      {
        title: 'Amélioration de la gestion des préférences utilisateur',
        description: 'Optimisation du contrôleur utilisateur',
      },
      {
        title: "Amélioration de l'affichage des composants",
        description:
          "Optimisation de l'affichage des dialogues et cartes de demande dans l'interface utilisateur pour une meilleure expérience.",
      },
      {
        title: 'Notifications par email pour les utilisateurs en attente',
        description:
          'Ajout de notifications par email automatiques pour informer les utilisateurs en attente de validation de leur compte.',
      },
    ],
    bugFixes: [
      {
        title: 'Nettoyage des logs de débogage',
        description:
          'Suppression des logs de débogage dans plusieurs contrôleurs et fichiers utilitaires pour améliorer la lisibilité du code.',
      },
      {
        title: "Correction des problèmes d'affichage",
        description:
          "Résolution des problèmes d'affichage dans l'interface utilisateur, notamment dans les dialogues et les cartes de demande.",
      },
      {
        title: 'Amélioration de la gestion des erreurs MongoDB',
        description:
          "Ajout de logs pour afficher l'URI de connexion MongoDB en cas d'erreur, facilitant le débogage des problèmes de connexion.",
      },
    ],
    technicalNotes: [
      {
        title: 'Sécurisation de la configuration MongoDB',
        description:
          "Modification de l'URI de connexion MongoDB pour utiliser des variables d'environnement, améliorant la sécurité des informations sensibles.",
      },
      {
        title: 'Service de sauvegarde automatisé',
        description:
          "Ajout d'un service de sauvegarde MongoDB dans docker-compose.yml avec un script de sauvegarde associé pour automatiser les sauvegardes.",
      },
      {
        title: 'Optimisation des fichiers Docker',
        description:
          'Simplification du Dockerfile en supprimant des lignes inutiles et amélioration de la configuration docker-compose pour une meilleure gestion des volumes.',
      },
      {
        title: 'Mise à jour des dépendances',
        description:
          'Mise à jour des dépendances dans package-lock.json et package.json pour assurer la compatibilité avec les dernières versions.',
      },
    ],
  },
  {
    id: '0.202506.1',
    version: 'alpha-202506.1',
    releaseDate: '30/06/2025',
    description: 'Alpha initiale, version de test pour les utilisateurs de LFFF',
    technicalNotes: [
      {
        title: 'Mails inactif',
        description: 'Les mails sont actuellement en cours de développement, ils ne sont pas encore utilisables.',
      },
    ],
    links: [
      { label: 'Documentation', url: 'https://docs.example.com/v2.1.0' },
      { label: 'Guide de migration', url: 'https://docs.example.com/migration' },
    ],
  },
  {
    id: '0.202508.1',
    version: 'alpha-202508.1',
    releaseDate: '09/08/2025',
    description:
      "Nouvelle version avec des améliorations majeures de l'interface utilisateur et de nouvelles fonctionnalités.",
    improvements: [
      {
        title: 'Ajout de la page de financement',
        description: 'Ajout de la page de financement pour suivre les dépenses et les campagnes de dons.',
      },
      {
        title: 'Ajout de la page de patch notes',
        description: "Ajout de la page de patch notes pour suivre les évolutions et nouveautés de l'application.",
      },
      {
        title: 'Optimisation des performances',
        description: 'Amélioration significative des temps de chargement des demandes et de la réactivité.',
      },
      {
        title: "Amélioration de l'affichage des transactions",
        description: "Amélioration de l'affichage des transactions pour une meilleure lisibilité et ajout des noms.",
      },
      {
        title: 'Ajout du champ téléphone',
        description:
          'Ajout du champ téléphone dans le profil pour permettre aux utilisateurs de renseigner leur numéro de téléphone.',
      },
      {
        title: 'Ajout du champ date de naissance',
        description:
          'Ajout du champ date de naissance dans le profil pour permettre aux utilisateurs de renseigner leur date de naissance.',
      },
      {
        title: "Modification de l'interface de la page d'accueil",
        description:
          "Modification de l'interface de la page d'accueil pour une meilleure lisibilité et une meilleure expérience utilisateur.",
      },
      {
        title: 'Intégration des règles',
        description: "Ajout des règles de calcul au regarde l'arrété 2024 (3/7) pour le calcul des compatibilités.",
      },
    ],
    bugFixes: [
      {
        title: 'Correction du problème de synchronisation',
        description: 'Résolution du problème de synchronisation des données entre pages.',
      },
      {
        title: "Correction des erreurs d'affichage",
        description: "Correction des problèmes d'affichage sur les écrans de petite taille.",
      },
    ],
    technicalNotes: [
      {
        title: "Tests de l'email",
        description: "Tests de l'email pour la notification des utilisateurs.",
      },
    ],
    links: [
      { label: 'Documentation', url: 'https://docs.example.com/v2.1.0' },
      { label: 'Guide de migration', url: 'https://docs.example.com/migration' },
    ],
  },
  {
    id: '0.202509.1',
    version: 'alpha-202509.1',
    releaseDate: '01/09/2025',
    description:
      "Nouvelle version avec des améliorations majeures de l'interface utilisateur et de nouvelles fonctionnalités.",
    improvements: [
      {
        title: 'Ajout de la page admin panel',
        description: 'Ajout de la page admin panel pour la gestion des utilisateurs et des paramètres.',
      },
      {
        title: 'Ajout de la fonctionnalité "Absences"',
        description: 'Ajout de la fonctionnalité "Absences" pour la gestion des absences des utilisateurs.',
      },
      {
        title: 'Refactorisation des tours de service',
        description: "Refactorisation des tours de service pour s'adapter au nouveau format de données.",
      },
      {
        title: "Amélioration de l'interface du calendrier",
        description:
          "Amélioration de l'interface du calendrier pour une meilleure lisibilité et une meilleure expérience utilisateur.",
      },
      {
        title: 'Ajout des mails de notifications',
        description: 'Ajout des mails de notifications',
      },
      {
        title: 'Ajout du panel stats',
        description: "Ajout du panel stats sur la page d'accueil",
      },
      {
        title: 'Préparation des retours haptiques',
        description: 'Préparation des retours haptiques déploiement Android',
      },
    ],
    bugFixes: [
      {
        title: 'Correction de problèmes de persistence de la connexion',
        description: 'Réécriture du code pour la gestion des tokens.',
      },
      {
        title: "Correction d'erreurs de navigation",
        description: 'Correction des problèmes de navigation.',
      },
    ],
    technicalNotes: [
      {
        title: 'Email validés',
        description: 'Validation du fonctionnement des emails.',
      },
      {
        title: 'Permutations corrompues',
        description: 'Certaines permutations ont été corrompues.',
      },
    ],
    links: [],
  },
];
