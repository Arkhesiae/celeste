import Center from '../../models/Center.js';
import User from '../../models/User.js';
import Team from '../../models/Team.js';
import Rotation from '../../models/Rotation.js';
import { findOrThrow } from '../../utils/mongo.js';
import { todayIn } from '../../utils/dates/plainDate.js';
import { fieldsOnLeavingCenter } from '../user/user.leaveCenter.js';
import { getCenterTimeZone } from './center.timezone.js';

/**
 * Suppression (logique) d'un centre, de ses tours de service et de ses équipes. Ses utilisateurs en sont détachés, avec les mêmes
 * changements de compte que pour tout départ d'un centre (`fieldsOnLeavingCenter`) : plus d'équipe à partir d'aujourd'hui (les
 * équipes passées restent), plus de rôle d'administrateur local. Leurs demandes et entrées à venir ne sont pas encore assainies
 * (known issue #127) : `sanitizeUserPeriod` demande une transaction.
 *
 * Pas de transaction : la base de production peut être un serveur seul, où elle échouerait (known issue #119). Le centre est donc
 * marqué supprimé **en dernier** : après un échec en cours de route il est toujours là, et relancer la suppression la termine (chaque
 * étape peut être rejouée). Ne pas remonter cette écriture.
 * @param {string} id - centre ; 404 s'il n'existe pas
 */
export async function deleteCenter (id) {
    const center = await findOrThrow(Center, id, { message: 'Centre non trouvé' });

    const today = todayIn(await getCenterTimeZone(id)).toString();
    for (const member of await User.find({ centerId: id }).select('teams isAdmin adminType')) {
        // updateOne et non save : un ancien compte qui ne passe plus la validation du schéma ne doit pas bloquer la suppression
        await User.updateOne(
            { _id: member._id },
            { $unset: { centerId: "" }, $set: fieldsOnLeavingCenter(member, today) }
        );
    }
    // Les demandes de mutation vers ce centre ne pourraient plus jamais être acceptées : leurs auteurs seraient bloqués
    await User.updateMany({ 'pendingCenterTransfer.toCenterId': id }, { $set: { pendingCenterTransfer: null } });

    await Rotation.updateMany({ centerId: id }, { $set: { deleted: true } });
    await Team.updateMany({ center: id }, { $set: { deleted: true } });

    center.deleted = true;
    await center.save();
}
