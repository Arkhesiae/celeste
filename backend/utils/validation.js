import { Temporal } from '@js-temporal/polyfill';
import { toPlainDate } from './dates/plainDate.js';
import { isValidId } from './ids.js';
import { AppError } from '../error/AppError.js';
import { CALENDAR_COMMENT_MAX_LENGTH, EMAIL_MAX_LENGTH } from '../config/limits.js';
import { MIN_PASSWORD_LENGTH } from '../config/auth.js';

/** La seule règle d'une adresse e-mail (contrôleurs et modèle `User`) ; sans répétitions imbriquées, qui bloqueraient le serveur */
export const isValidEmail = (email) =>
    typeof email === 'string' && email.length <= EMAIL_MAX_LENGTH && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

/** Jour calendaire réel au format YYYY-MM-DD (2026-02-30 est refusé, contrairement à une simple vérification de forme) */
export const isValidDate = (date) => typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date) && toPlainDate(date) !== null;

/** Heure `HH:mm` (même format que les modèles Shift, Variation et CalendarEntry) */
export const isValidTime = (time) => typeof time === 'string' && /^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/.test(time);

/** Période valide : deux dates (YYYY-MM-DD ou ISO, seul le jour compte) avec début <= fin */
export const isValidDateRange = ({ startDate, endDate }) => {
    const start = toPlainDate(startDate);
    const end = toPlainDate(endDate);
    return !!start && !!end && Temporal.PlainDate.compare(start, end) <= 0;
}

/**
 * Contrôles d'entrée des contrôleurs : chacun renvoie la valeur si elle est valide, sinon lève une `AppError` 400.
 * Ils servent à refuser tôt une requête mal formée ; les règles métier restent dans les services.
 */

/** Identifiant MongoDB */
export const assertId = (value, label = 'Identifiant') => {
    if (!isValidId(value)) {
        throw new AppError(`${label} invalide`, 400);
    }
    return value;
};

/** Texte obligatoire : chaîne non vide (espaces retirés). À passer avant toute requête : un objet `{ $ne: null }` est un filtre */
export const requiredText = (value, label) => {
    if (typeof value !== 'string' || !value.trim()) {
        throw new AppError(`${label} requis`, 400);
    }
    return value.trim();
};

/** Adresse e-mail */
export const assertEmail = (value) => {
    if (!isValidEmail(value)) {
        throw new AppError('Adresse email invalide', 400);
    }
    return value;
};

/** Nouveau mot de passe (inscription, réinitialisation, changement) : gardé tel quel, espaces compris */
export const assertPassword = (value) => {
    if (typeof value !== 'string' || value.length < MIN_PASSWORD_LENGTH) {
        throw new AppError(`Le mot de passe doit contenir au moins ${MIN_PASSWORD_LENGTH} caractères`, 400);
    }
    return value;
};

/** Jour calendaire (YYYY-MM-DD, ou date ISO dont seul le jour compte) */
export const assertDay = (value, label = 'Date') => {
    if (typeof value !== 'string' || !toPlainDate(value)) {
        throw new AppError(`${label} invalide`, 400);
    }
    return value;
};

/** Entier strictement positif (accepte un nombre ou sa forme texte) */
export const assertPositiveInteger = (value, label = 'Valeur') => {
    const number = typeof value === 'string' && value.trim() !== '' ? Number(value) : value;
    if (!Number.isInteger(number) || number <= 0) {
        throw new AppError(`${label} invalide`, 400);
    }
    return number;
};

/** Objet simple (ni tableau, ni null) */
export const assertObject = (value, label = 'Données') => {
    if (typeof value !== 'object' || value === null || Array.isArray(value)) {
        throw new AppError(`${label} invalides`, 400);
    }
    return value;
};

/** Commentaire d'un jour du calendrier : texte rogné (`''` si ce n'est pas une chaîne), 400 au-delà de la limite */
export const normalizeComment = (value) => {
    const comment = typeof value === 'string' ? value.trim() : '';
    if (comment.length > CALENDAR_COMMENT_MAX_LENGTH) {
        throw new AppError(`Le commentaire est limité à ${CALENDAR_COMMENT_MAX_LENGTH} caractères`, 400);
    }
    return comment;
};
