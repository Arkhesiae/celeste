import User from '../../models/User.js';
import Center from '../../models/Center.js';
import { isActiveAccount } from '../../utils/accounts.js';
import { buildMail, deliver, neverThrow, plainText, wantsMail } from './email.compose.js';

/**
 * Mail « mutation acceptée » à l'utilisateur qui change de centre. À appeler APRÈS le commit ; ne lève jamais. Rien n'est envoyé à
 * un utilisateur sans adresse, désactivé ou ayant coupé les mails.
 */
export const notifyCenterTransferAccepted = (userId, previousCenterId) =>
  neverThrow('mutation acceptée', async () => {
    const user = await User.findById(userId).select('name email isActive preferences centerId').lean();
    if (!wantsMail(user) || !isActiveAccount(user)) return { sent: 0 };

    const [center, previousCenter] = await Promise.all(
      [user.centerId, previousCenterId].map((id) => Center.findById(id).select('name').lean()),
    );
    const data = { userName: user.name, centerName: center?.name, previousCenterName: previousCenter?.name };

    return deliver(
      await buildMail({
        to: user.email,
        subject: 'Votre mutation est acceptée',
        template: 'centerTransferAccepted',
        data,
        text: plainText(
          user.name,
          `Votre demande de changement de centre a été acceptée : vous faites désormais partie du centre ${data.centerName}.`,
          "Vous n'êtes plus rattaché(e) à une équipe, votre solde de points repart de 0, et vos demandes et entrées de planning à venir dans l'ancien centre ont été annulées.",
        ),
      }),
    );
  });
