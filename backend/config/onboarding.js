/**
 * Parcours de découverte (« XP », expérimental) : les quêtes et ce qu'elles rapportent. Leur libellé, leur icône, leur chapitre et le
 * nom des niveaux sont dans le front (front/src/onboarding/quests.js) ; la façon de les vérifier dans
 * services/onboarding/onboarding.progress.js. Total : 3000 XP. Le badge est acquis quand toutes les quêtes le sont, et le reste même
 * si une quête est ajoutée ensuite.
 *
 * Les quêtes `starter` forment la prise en main : tant qu'elles ne sont pas toutes acquises, les autres sont verrouillées (ni
 * vérifiées, ni comptées). Ce qui a été fait avant compte dès le déverrouillage, sauf un palier de solde, lu au moment même.
 *
 * Une quête à palier donne ce qui est mesuré (`measure`) et le seuil à atteindre (`target`) :
 *  - `accepted` : le nombre de demandes de collègues acceptées ;
 *  - `balance` : le solde de points au moment de la lecture ; un `target` négatif s'atteint en descendant jusqu'à lui.
 *
 * Les quêtes `special` sont de saison : sans XP, et le badge ne les exige pas (on ne peut les acquérir qu'une nuit de l'année). Elles
 * restent vérifiables après le badge. Elles se débloquent comme les autres avec la prise en main.
 */
import { MIN_POINTS_BALANCE } from './points.js';

export const ONBOARDING_QUESTS = [
    // Prise en main
    { id: 'avatar', xp: 50, starter: true },       // choisir un avatar
    { id: 'phone', xp: 100, starter: true },       // renseigner son numéro de téléphone
    { id: 'team', xp: 100, starter: true },        // rejoindre une équipe
    { id: 'note', xp: 50, starter: true },         // écrire une note sur un jour du planning
    { id: 'entry', xp: 50, starter: true },        // ajouter une affectation à son calendrier
    { id: 'variation', xp: 50, starter: true },    // choisir la variante d'une vacation (acquise si le centre n'en a aucune)
    { id: 'assistance', xp: 50, starter: true },   // écrire à l'assistance

    // Missions
    { id: 'demand', xp: 150 },      // publier une demande
    { id: 'accept', xp: 200, measure: 'accepted', target: 1 },
    { id: 'transfer', xp: 100 },    // transférer des points
    { id: 'complete', xp: 250 },    // mener une demande acceptée jusqu'à son jour passé

    // Exploits : demandes acceptées
    { id: 'accept5', xp: 150, measure: 'accepted', target: 5 },
    { id: 'accept10', xp: 250, measure: 'accepted', target: 10 },
    { id: 'accept25', xp: 350, measure: 'accepted', target: 25 },
    { id: 'accept50', xp: 500, measure: 'accepted', target: 50 },

    // Paliers de points
    { id: 'pointsFloor', xp: 100, measure: 'balance', target: MIN_POINTS_BALANCE },
    { id: 'points20', xp: 50, measure: 'balance', target: 20 },
    { id: 'points40', xp: 100, measure: 'balance', target: 40 },
    { id: 'points80', xp: 150, measure: 'balance', target: 80 },
    { id: 'points100', xp: 200, measure: 'balance', target: 100 },

    // De saison : un remplacement accepté qui empiète sur la nuit (18 h - 6 h), de n'importe quelle année
    { id: 'christmas', xp: 0, special: true },      // nuit du 24 au 25 décembre
    { id: 'newYearsEve', xp: 0, special: true },    // nuit du 31 décembre au 1er janvier
];

/** La plage d'une nuit de fête : de `from` le soir du jour donné à `to` le lendemain matin (heures locales du centre) */
export const SEASON_NIGHT = { from: '18:00', to: '06:00' };
