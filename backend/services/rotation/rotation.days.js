import { AppError } from '../../error/AppError.js';
import { isValidTime } from '../../utils/validation.js';
import { MAX_SHIFT_POINTS } from '../../config/points.js';

/**
 * Forme d'un jour de tour de service reçu du client. La création d'un tour et la modification d'un jour passent par ce même
 * contrôle, avant leur première écriture : un jour invalide ne laisse ni vacation ni variante à moitié enregistrée.
 */

const isObject = (value) => typeof value === 'object' && value !== null && !Array.isArray(value);
export const isFilledText = (value) => typeof value === 'string' && value.trim() !== '';
const isOptionalBoolean = (value) => value === undefined || value === null || typeof value === 'boolean';
const hasHours = (value) => isValidTime(value?.startTime) && isValidTime(value?.endTime);
const isShiftPoints = (value) => Number.isInteger(value) && value >= 0 && value <= MAX_SHIFT_POINTS;

/**
 * Lève une `AppError` 400 si le jour est mal formé. Les horaires et variantes d'un jour de repos ne sont pas contrôlés :
 * ils ne sont pas enregistrés.
 * @param {*} day - jour reçu
 * @param {string} [label] - nom du jour dans le message d'erreur
 */
export const assertRotationDay = (day, label = 'Jour') => {
    const refuse = (message) => {
        throw new AppError(`${label} : ${message}`, 400);
    };

    if (!isObject(day)) refuse('données invalides');
    if (!isFilledText(day.name)) refuse('le nom est requis');
    if (day.type !== 'work' && day.type !== 'rest') refuse('type inconnu (travail ou repos attendu)');
    if (!isOptionalBoolean(day.optional)) refuse('le caractère optionnel est invalide');
    if (day.order !== undefined && day.order !== null && !(Number.isInteger(day.order) && day.order > 0)) {
        refuse('la position est invalide');
    }
    if (day.type === 'rest') return;

    if (!hasHours(day.default)) refuse('un jour de travail doit avoir un début et une fin au format HH:MM');
    if (!isOptionalBoolean(day.default.endsNextDay)) refuse('la fin le lendemain est invalide');
    if (day.default.points !== undefined && day.default.points !== null && !isShiftPoints(day.default.points)) {
        refuse(`les points doivent être un nombre entier de 0 à ${MAX_SHIFT_POINTS}`);
    }

    const variations = day.variations ?? [];
    if (!Array.isArray(variations)) refuse('les variantes sont invalides');
    for (const variation of variations) {
        if (!isFilledText(variation?.name)) refuse('chaque variante doit avoir un nom');
        if (!hasHours(variation)) refuse('chaque variante doit avoir un début et une fin au format HH:MM');
        if (!isOptionalBoolean(variation.endsNextDay)) refuse("la fin le lendemain d'une variante est invalide");
    }
};
