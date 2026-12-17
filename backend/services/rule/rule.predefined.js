// predefinedRules.js
export const predefinedRules = [
    {
        name: 'Transparence',
        description: 'Activer la transparence des points',
        defaultValue: false,
    },
    {
        name: 'Mailing administration',
        description: 'Activer l\'envoi automatique de mails à l\'administration',
        defaultValue: { enabled: false, emails: [] },
    },
    {
        name: 'Envoi différé des demandes',
        description: 'Prévenir par mail les agents compatibles par vagues selon leur solde de points (les soldes les plus bas d\'abord)',
        defaultValue: { enabled: false, bandSize: 10, delayMinutes: 30 },
    },
];
