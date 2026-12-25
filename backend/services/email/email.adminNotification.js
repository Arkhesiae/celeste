import * as emailService from './email.transport.js';
import { formatDateFr } from '../../utils/dates/format.js';
import { fullName } from '../../utils/names.js';
import { buildMail, plainText } from './email.compose.js';

/**
 * Prévient les administrateurs d'un centre qu'une inscription attend leur approbation
 * @param {string[]} adminEmails
 * @param {Object} newUser - le nouvel utilisateur créé
 * @param {Object} center - son centre
 * @returns {Promise<Object>} résultat de l'envoi ({ total, sent, failed, errors })
 */
async function sendAdminNotificationEmail(adminEmails, newUser, center) {
  return emailService.sendBulkEmail(
    adminEmails,
    await buildMail({
      subject: `Nouvelle inscription en attente d'approbation - ${center.name}`,
      template: 'adminNotification',
      data: {
        newUserName: fullName(newUser),
        newUserEmail: newUser.email,
        newUserCenter: center.name,
        newUserCenterOACI: center.OACI,
        newUserCreatedAt: formatDateFr(newUser.createdAt, { short: true }),
      },
      text: plainText(
        null,
        `${fullName(newUser)} (${newUser.email}) s'est inscrit(e) au centre ${center.name} et attend votre approbation.`,
        "Connectez-vous à l'interface d'administration pour examiner cette inscription.",
      ),
    }),
  );
}

export { sendAdminNotificationEmail };
