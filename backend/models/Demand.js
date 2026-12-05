import mongoose from 'mongoose';
import { dayField } from '../utils/dates/dayFields.js';
import { AppError } from '../error/AppError.js';

const NewShiftSchema = new mongoose.Schema({
    shift: { type: mongoose.Schema.Types.ObjectId, ref: 'Shift' },
    // TEMPORARY(day-fields): ancien champ Date (posterShift.date / accepterShift.date), a supprimer avec la bascule (reste `day`).
    date: { type: Date, required: false },
    day: dayField,   // jumeau « jour » de date (YYYY-MM-DD), migration en cours
    teamId: { type: mongoose.Schema.Types.ObjectId, ref: 'Team' },
    selectedVariation: { type: mongoose.Schema.Types.ObjectId, ref: 'Variation', default: null },
});

const DemandSchema = new mongoose.Schema({
    posterId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
        index: true
    },
    accepterId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        default: null
    },
    posterShift: {
        type: NewShiftSchema,
        required: true
    },
    accepterShift: {
        type: NewShiftSchema,
        default: null
    },
    centerId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Center',
        required: true,
    },
    rotation: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Rotation'
    },
    acceptedSwitches: [
        {
            shift: { type: mongoose.Schema.Types.ObjectId, ref: 'Shift' },
            points: {
                type: Number,
                default: 0,
                min: [0, 'Les points doivent être positifs']
            }
        }],
    isTrueSwitch: { type: Boolean, default: false },
    type: { type: String, enum: ['switch', 'hybrid', 'substitution'] },
    comment: {
        type: String,
        default: ''
    },
    points: {
        type: Number,
        required: true,
        min: [0, 'Les points doivent être positifs']
    },
    status: {
        type: String,
        enum: ['open', 'accepted', 'completed', 'cancelled', 'expired', 'system-cancelled'],
        default: 'open'
    },
    deleted: {
        type: Boolean,
        default: false,
        index: true
    },
    reservedForUserId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        default: null
    },
    seenBy: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    }],
    consultedBy: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    }],
    interested: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    }],
    dependsOn: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Demand'
    }],
    // Celles de `dependsOn` ajoutées par l'acceptation (l'accepteur cède une vacation reçue de l'une d'elles) : retirées au
    // désistement, à la différence de celles posées à la publication
    acceptanceDependsOn: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Demand'
    }],
    mailStatus: {
        type: String,
        enum: ['sent', 'pending'],
        default: 'pending'
    },
    // Instant de l'acceptation en cours ; absent des demandes acceptées avant le 2026-12-05
    acceptedAt: {
        type: Date,
        default: null
    },
    // Ceux qui se sont désistés d'eux-mêmes (parcours de découverte) ; jamais renvoyé par une lecture
    withdrawnBy: {
        type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
        select: false,
        default: undefined
    },
    // Date d'envoi du rappel de la veille à l'accepteur ; remis à null à chaque nouvelle acceptation
    reminderSentAt: {
        type: Date,
        default: null
    },
    createdAt: {
        type: Date,
        default: Date.now
    },
    updatedAt: {
        type: Date,
        default: Date.now
    }
}, {
    timestamps: true,
    // Le modèle s'appelait Substitution : la collection garde son nom pour ne pas migrer les données
    collection: 'substitutions'
});

// Ajout des index pour optimiser les requêtes fréquentes
DemandSchema.index({ status: 1 });
DemandSchema.index({ centerId: 1 });

DemandSchema.pre('save', async function () {
    if (this.dependsOn) {
        let current = await Demand.findById(this.dependsOn);
        const seen = new Set([this._id.toString()]);
        while (current?.dependsOn) {
            if (seen.has(current.dependsOn.toString()))
                throw new AppError('Cycle détecté dans dependsOn', 400);
            seen.add(current.dependsOn.toString());
            current = await Demand.findById(current.dependsOn);
        }
    }
});

const Demand = mongoose.model('Demand', DemandSchema);

export default Demand;
