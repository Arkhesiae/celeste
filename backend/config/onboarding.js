/**
 * Parcours de découverte (« XP », expérimental) : les quêtes et ce qu'elles rapportent. Leur libellé, leur icône, leur chapitre et le
 * nom des niveaux sont dans le front (front/src/onboarding/quests.js) ; la façon de les vérifier dans
 * services/onboarding/onboarding.progress.js. Total : 4250 XP. Le badge est acquis quand toutes les quêtes le sont, et le reste même
 * si une quête est ajoutée ensuite.
 *
 * Les quêtes `starter` forment la prise en main : tant qu'elles ne sont pas toutes acquises, les autres sont verrouillées (ni
 * vérifiées, ni comptées). Ce qui a été fait avant compte dès le déverrouillage, sauf un palier de solde, lu au moment même.
 *
 * Une quête à palier donne ce qui est mesuré (`measure`) et le seuil à atteindre (`target`) :
 *  - `accepted` : le nombre de demandes de collègues acceptées ;
 *  - `helped` : le nombre de collègues différents dont on a accepté une demande ;
 *  - `helpers` : le nombre de collègues différents qui ont accepté une des siennes ;
 *  - `weekend` : le nombre de remplacements acceptés dont la vacation commence un samedi ou un dimanche ;
 *  - `balance` : le solde de points au moment de la lecture ; un `target` négatif s'atteint en descendant jusqu'à lui.
 *
 * Les quêtes `special` sont hors badge : sans XP et non exigées. Ce sont les quêtes annexes (facultatives), celles de saison (acquises un
 * jour de l'année seulement) et les imprévus (annuler, se désister), que personne ne doit avoir à provoquer. Elles restent
 * vérifiables après le badge. Elles se débloquent comme les autres avec la prise en main.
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

    // Missions
    { id: 'demand', xp: 150 },      // publier une demande
    { id: 'accept', xp: 200, measure: 'accepted', target: 1 },
    { id: 'transfer', xp: 100 },    // transférer des points
    { id: 'complete', xp: 250 },    // mener une demande acceptée jusqu'à son jour passé
    { id: 'swap', xp: 150 },        // mener une permutation jusqu'à son jour passé, d'un côté ou de l'autre
    { id: 'guild', xp: 150, measure: 'helpers', target: 3 },
    { id: 'mercenary', xp: 100 },   // rejoindre une équipe en renfort
    { id: 'oracle', xp: 100 },      // publier une demande au moins `EARLY_DEMAND_DAYS` jours avant son jour
    { id: 'giveAndTake', xp: 100 }, // avoir accepté une demande et avoir eu une des siennes acceptée

    // Exploits : demandes acceptées
    { id: 'accept5', xp: 150, measure: 'accepted', target: 5 },
    { id: 'accept10', xp: 250, measure: 'accepted', target: 10 },
    { id: 'accept25', xp: 350, measure: 'accepted', target: 25 },
    { id: 'accept50', xp: 500, measure: 'accepted', target: 50 },

    // Exploits : autour des demandes acceptées
    { id: 'nightWatch', xp: 150 },  // accepter un remplacement sur un contrôle de nuit
    { id: 'weekend', xp: 200, measure: 'weekend', target: 3 },
    { id: 'companion', xp: 200, measure: 'helped', target: 5 },
    { id: 'lastMinute', xp: 150 },  // accepter une demande moins de `LAST_MINUTE_HOURS` heures avant le début de la vacation

    // Paliers de points
    { id: 'pointsFloor', xp: 100, measure: 'balance', target: MIN_POINTS_BALANCE },
    { id: 'points20', xp: 50, measure: 'balance', target: 20 },
    { id: 'points40', xp: 100, measure: 'balance', target: 40 },
    { id: 'points80', xp: 150, measure: 'balance', target: 80 },
    { id: 'points100', xp: 200, measure: 'balance', target: 100 },

    // Annexes : hors badge, facultatives
    { id: 'assistance', xp: 0, special: true },     // écrire à l'assistance

    // Imprévus : hors badge
    { id: 'cancel', xp: 0, special: true },         // une de ses demandes est annulée
    { id: 'withdraw', xp: 0, special: true },       // se désister d'une demande acceptée

    // De saison : un remplacement accepté, de n'importe quelle année, qui empiète sur la nuit (18 h - 6 h) ou commence le jour dit
    { id: 'christmas', xp: 0, special: true },      // nuit du 24 au 25 décembre
    { id: 'newYearsEve', xp: 0, special: true },    // nuit du 31 décembre au 1er janvier
    { id: 'bastilleDay', xp: 0, special: true },    // nuit du 14 au 15 juillet
    { id: 'mayDay', xp: 0, special: true },         // vacation commençant le 1er mai
];

export const EARLY_DEMAND_DAYS = 30;
export const LAST_MINUTE_HOURS = 48;

/** La plage d'une nuit de fête : de `from` le soir du jour donné à `to` le lendemain matin (heures locales du centre) */
export const SEASON_NIGHT = { from: '18:00', to: '06:00' };
