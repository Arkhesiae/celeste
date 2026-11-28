import User from '../../models/User.js';
import { activeAccount, isActiveAccount } from '../../utils/accounts.js';

/** Questions sur les rôles d'administrateur, lues par plusieurs flux (retrait du rôle, départ d'un centre, suppression) */

/** Vrai quand ce compte est le seul administrateur local actif de son centre (un compte désactivé n'administre plus rien) */
export async function isLastCenterAdmin (user) {
    if (!user.isAdmin || user.adminType !== 'local' || !user.centerId || !isActiveAccount(user)) return false;
    const others = await User.countDocuments({
        centerId: user.centerId,
        isAdmin: true,
        adminType: 'local',
        ...activeAccount(),
        _id: { $ne: user._id }
    });
    return others === 0;
}
