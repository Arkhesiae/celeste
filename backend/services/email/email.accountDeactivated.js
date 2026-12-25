import User from '../../models/User.js';
import Center from '../../models/Center.js';
import { buildMail, deliver, neverThrow, plainText, wantsMail } from './email.compose.js';

/**
 * Mail « compte désactivé » à la personne dont le compte vient de l'être. À appeler APRÈS le commit ; ne lève jamais. Rien n'est
 * envoyé à un utilisateur sans adresse ou ayant coupé les mails.
 */
export const notifyAccountDeactivated = (userId) =>
  neverThrow('compte désactivé', async () => {
    const user = await User.findById(userId).select('name email preferences centerId').lean();
    if (!wantsMail(user)) return { sent: 0 };

    const centerName = (await Center.findById(user.centerId).select('name').lean())?.name;

    return deliver(
      await buildMail({
        to: user.email,
        subject: 'Votre compte est désactivé',
        template: 'accountDeactivated',
        data: { userName: user.name, centerName },
        text: plainText(
          user.name,
          `Votre compte Céleste a été désactivé${centerName ? ` par l'administration du centre ${centerName}` : ''}. Vous ne pouvez plus vous connecter.`,
          'Vos demandes à venir ont été annulées, et vous avez été retiré(e) de celles que vous aviez acceptées.',
          "Si vous pensez qu'il s'agit d'une erreur, contactez l'administrateur de votre centre.",
        ),
      }),
    );
  });
