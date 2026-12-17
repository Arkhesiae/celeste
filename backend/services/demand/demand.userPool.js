import pLimit from 'p-limit';
import User from '../../models/User.js';
import { categorize } from './compatibility/compatibility.categorize.js';
import { getCenterTimeZone } from '../center/center.timezone.js';
import { generateMapFromDemands } from '../planning/planning.shiftsMap.js';
import { posterDayOf } from '../../utils/dates/dayAccess.js';
import { activeAccount } from '../../utils/accounts.js';

const limit = pLimit(10);

/**
 * Calcule le pool d'utilisateurs pouvant potentiellement accepter une demande
 * @param {Object} demand - La demande
 * @param {string} demand.type - Le type de demande ('substitution', 'hybrid', 'switch')
 * @param {Object} demand.posterShift - Le shift du poster
 * @param {Array} demand.acceptedSwitches - Les shifts acceptés pour l'échange
 * @param {string} demand.centerId - L'ID du centre
 * @param {Object} [options]
 * @param {Array} [options.userIds] - ne calculer que pour ces personnes (mails différés)
 * @returns {Promise<Array>} Liste des utilisateurs avec leurs capacités (canSwitch, limit)
 */
const computeUserPool = async (demand, { userIds } = {}) => {
    try {
        const users = await User.find({
            centerId: demand.centerId,
            _id: userIds ? { $in: userIds, $ne: demand.posterId } : { $ne: demand.posterId },
            ...activeAccount(),
            registrationStatus: 'verified',
            'preferences.emails.all': { $ne: false },

        });

        console.log("Found", users.length, "users for demand");
        
        // Tous les utilisateurs du pool sont du centre de la demande : un seul fuseau pour tous les plannings
        const timeZone = await getCenterTimeZone(demand.centerId);

        let totalt1 = performance.now();
        const results = await Promise.allSettled(
            users.map((user) => limit(async () => {
                // let t1 = performance.now();
                const shiftsMap = await generateMapFromDemands([demand], user._id);
                // let t2 = performance.now();
                // c onsole.log("Time taken to generate shifts map and categorize demand :", t2 - t1);
                const categorizedDemand = await categorize(demand, shiftsMap, { timeZone });


                let canSwitch = false;
                let canReplace = false;
                let canAccept = false;

                switch (demand.type) {
                    case 'switch':
                        canSwitch = categorizedDemand.canSwitch && categorizedDemand.limit.length === 1;
                        canAccept = canSwitch;
                        break;
                    case 'hybrid':
                        canSwitch = categorizedDemand.canSwitch && categorizedDemand.limit.length === 1;
                        canReplace = categorizedDemand.limit.length === 0;
                        canAccept = canSwitch || canReplace;
                        break;
                    case 'substitution':
                        canReplace = categorizedDemand.limit.length === 0;
                        canAccept = canReplace;
                        break;
                }

                if (!canAccept) return null;

                const mailPrefs = user.preferences.emails.categories || {};

                let isSendable = false;

                if (demand.type === 'switch') {
                    isSendable = mailPrefs.switch;

                } else if (demand.type === 'substitution') {
                    isSendable = mailPrefs.replacement;

                } else if (demand.type === 'hybrid') {
                    if (canSwitch && mailPrefs.switch) isSendable = true;
                    if (canReplace && mailPrefs.replacement) isSendable = true;

                }



                if (!isSendable) return null;



                return {
                    currentTeam: user.currentTeam,
                    userId: user._id,
                    name: user.name,
                    lastName: user.lastName,
                    email: user.email,
                    points: user.points,
                    canSwitch,
                    canReplace,
                    // La vacation donnée en échange : le mail n'annonce que cette permutation-là
                    heldShift: canSwitch ? shiftsMap.get(posterDayOf(demand)) : null,
                    limit: categorizedDemand.limit,
                    rest: categorizedDemand.rest,
                    shiftsMap
                };
            }))
        );

        let totalt2 = performance.now();
        console.log("Time taken to compute user pool:", totalt2 - totalt1);
        // Filter valid results
        const userPool = results
            .filter(r => r.status === "fulfilled" && r.value !== null)
            .map(r => r.value);

        console.log("Taille du pool :", userPool.length);
        return userPool;

    } catch (error) {
        console.error("Erreur lors du calcul du pool d'utilisateurs:", error);
        throw error;
    }
};

export { computeUserPool };
