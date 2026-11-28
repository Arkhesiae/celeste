import { v4 as uuidv4 } from 'uuid';
import { toDay } from '../../utils/dates/dayFields.js';
import { hash } from "bcrypt";
import User from '../../models/User.js';
import Center from '../../models/Center.js';
import { sendAdminNotificationEmail } from '../email/email.adminNotification.js';
import { AppError } from '../../error/AppError.js';
import { activeAccount } from '../../utils/accounts.js';
import { sameId } from '../../utils/ids.js';
import { findLiveCenter } from '../center/center.find.js';
import { findLiveTeam } from '../team/team.find.js';

export const createUserService = async (userData) => {
    const { name, lastName, password, email, centerId, team, points, approved } = userData;

    if (await User.exists({ email })) {
        throw new AppError('Cette adresse email est déjà utilisée', 400);
    }

    const hashedPassword = await hash(password, 10);
    const user = new User({
        name,
        lastName,
        email,
        id: uuidv4(),
        password: hashedPassword,
        centerId,
        points: points || 0,
        registrationStatus: approved ? 'verified' : 'pending',
    });


    await findLiveCenter(centerId);
    const firstTeam = await findLiveTeam(team);
    if (!sameId(firstTeam.center, centerId)) {
        throw new AppError('Équipe non trouvée', 404);
    }
    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);
    
    user.teams.push({ teamId: firstTeam._id, fromDate: today, toDate: null, fromDay: toDay(today), toDay: null });

    await user.save();

    // Si l'utilisateur n'est pas approuvé, envoyer une notification aux administrateurs du centre
    if (!approved) {
        try {
            // Récupérer le centre et les administrateurs
            const center = await Center.findById(centerId);
            if (center) {
                const admins = await User.find({
                    centerId: centerId,
                    isAdmin: true,
                    ...activeAccount()
                }).select('email');

                const adminEmails = admins
                    .filter(admin => admin.email && admin.email.trim())
                    .map(admin => admin.email);

                if (adminEmails.length > 0) {
                    await sendAdminNotificationEmail(adminEmails, user, center);
                }
            }
        } catch (emailError) {
            // Ne pas faire échouer la création d'utilisateur si l'email échoue
            console.error('❌ Erreur lors de l\'envoi de la notification aux administrateurs:', emailError);
        }
    }

    return user;
};
