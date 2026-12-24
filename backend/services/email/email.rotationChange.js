import User from '../../models/User.js';
import Center from '../../models/Center.js';
import Rotation from '../../models/Rotation.js';
import * as emailService from './email.transport.js';
import { formatDateFr } from '../../utils/dates/format.js';
import { activeAccount } from '../../utils/accounts.js';
import { buildMail, neverThrow, plainText } from './email.compose.js';

/**
 * Mails du tour de service aux utilisateurs d'un centre : un nouveau tour est programmé, ou une activation annoncée est retirée.
 * Seuls les comptes vérifiés, actifs et n'ayant pas coupé les mails les reçoivent. À appeler APRÈS le commit ; ne lèvent jamais.
 */

const centerRecipients = async (centerId) => {
    const users = await User.find({
        centerId,
        registrationStatus: 'verified',
        ...activeAccount(),
        'preferences.emails.all': { $ne: false },
    }).select('name email').lean();
    return users.filter((user) => user.email?.trim());
};

const rotationById = (id) => (id ? Rotation.findById(id).select('name days').lean() : null);

/** Le même mail à chaque destinataire, salué par son prénom ; `{ sent }` compte ceux qui sont partis */
const mailCenter = async (recipients, { subject, template, data, paragraphs }) => {
    const mails = await Promise.all(recipients.map((user) => buildMail({
        to: user.email,
        subject,
        template,
        data: { ...data, userName: user.name },
        text: plainText(user.name, ...paragraphs),
    })));
    const { sent } = await emailService.sendMassEmail(mails);
    return { sent };
};

/**
 * Une activation ajoutée change le tour en vigueur à partir d'un jour.
 * @param {{ centerId, rotationId, previousRotationId?, day: string, demandsAffected: boolean }} change - `day` : YYYY-MM-DD
 */
export const notifyRotationChange = ({ centerId, rotationId, previousRotationId = null, day, demandsAffected }) =>
    neverThrow('nouveau tour de service', async () => {
        const recipients = await centerRecipients(centerId);
        if (!recipients.length) return { sent: 0 };

        const [center, rotation, previous] = await Promise.all([
            Center.findById(centerId).select('name').lean(),
            rotationById(rotationId),
            rotationById(previousRotationId),
        ]);
        const activationDate = formatDateFr(day);

        return mailCenter(recipients, {
            subject: `Nouveau tour de service à partir du ${activationDate}`,
            template: 'rotationChange',
            data: {
                centerName: center?.name,
                rotationName: rotation?.name,
                activationDate,
                previousRotationName: previous?.name,
                daysCount: rotation?.days?.length || undefined,
                demandsAffected,
            },
            paragraphs: [
                `Le tour de service « ${rotation?.name} » du centre ${center?.name} entre en vigueur le ${activationDate}${previous ? `, à la place de « ${previous.name} »` : ''}.`,
                'Votre planning est recalculé à partir de cette date : consultez-le dans Céleste.',
            ],
        });
    });

/**
 * Une activation en cours ou à venir est retirée et le tour en vigueur change à partir de ce jour.
 * @param {{ centerId, rotationId, replacementRotationId?, day: string, demandsAffected: boolean }} change - `rotationId` : le tour
 *   retiré ; `replacementRotationId` : celui qui s'applique à sa place, absent s'il n'y en a aucun
 */
export const notifyRotationRetraction = ({ centerId, rotationId, replacementRotationId = null, day, demandsAffected }) =>
    neverThrow('tour de service retiré', async () => {
        const recipients = await centerRecipients(centerId);
        if (!recipients.length) return { sent: 0 };

        const [center, rotation, replacement] = await Promise.all([
            Center.findById(centerId).select('name').lean(),
            rotationById(rotationId),
            rotationById(replacementRotationId),
        ]);
        const activationDate = formatDateFr(day);

        return mailCenter(recipients, {
            subject: `Tour de service retiré à partir du ${activationDate}`,
            template: 'rotationRetraction',
            data: {
                centerName: center?.name,
                rotationName: rotation?.name,
                activationDate,
                replacementRotationName: replacement?.name,
                demandsAffected,
            },
            paragraphs: [
                `Le tour de service « ${rotation?.name} », prévu au centre ${center?.name} à partir du ${activationDate}, est retiré.`,
                replacement
                    ? `Le tour « ${replacement.name} » s'applique à sa place à partir de cette date.`
                    : "Aucun tour de service ne s'applique à sa place à partir de cette date.",
                'Votre planning est recalculé : consultez-le dans Céleste.',
            ],
        });
    });
