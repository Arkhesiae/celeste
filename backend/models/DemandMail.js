import mongoose from 'mongoose';

/** Mail « nouvelle demande » différé d'une personne du pool, à envoyer à `notifyAt` (voir `demand.mailWaves.js`) */
const demandMailSchema = new mongoose.Schema({
    demandId: { type: mongoose.Schema.Types.ObjectId, ref: 'Demand', required: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    notifyAt: { type: Date, required: true, expires: '30d' }, // les lignes disparaissent seules
    sentAt: { type: Date, default: null }, // réservé avant l'envoi
});

demandMailSchema.index({ sentAt: 1, notifyAt: 1 });

export default mongoose.model('DemandMail', demandMailSchema);
