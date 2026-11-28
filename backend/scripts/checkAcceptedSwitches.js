/**
 * Contrôle **en lecture seule** : les demandes à venir (ou du jour), ouvertes ou acceptées, dont une vacation acceptée en échange
 * n'appartient pas au tour de service en vigueur leur jour. Avant le 2026-11-28, un changement de tour qui gardait toutes les
 * vacations travaillées laissait les anciens ids : personne ne pouvait accepter la permutation.
 *
 *   node backend/scripts/checkAcceptedSwitches.js      (base de MONGO_URI ; code de sortie 1 si une demande est signalée)
 *
 * Pour chaque vacation signalée, `successor` est la vacation de même rang du tour en vigueur, quand l'ancien tour (le seul du
 * centre qui contient cet id) a la même longueur et que ce rang est travaillé ; sinon `null` : à décider à la main.
 */
import 'dotenv/config';
import { pathToFileURL } from 'node:url';
import mongoose from 'mongoose';
import Demand from '../models/Demand.js';
import Rotation from '../models/Rotation.js';
import '../models/Shift.js';
import { activationAt, activationTimelineOf } from '../services/rotation/rotation.timeline.js';
import { CANCELLABLE_STATUSES } from '../services/demand/demand.cascade.js';
import { upcomingDemandFilter } from '../services/demand/demand.past.js';
import { getCenterTimeZones } from '../services/center/center.timezone.js';
import { posterDayOf } from '../utils/dates/dayAccess.js';
import { todayIn } from '../utils/dates/plainDate.js';
import { sameId } from '../utils/ids.js';

export async function findStaleAcceptedSwitches () {
    const centerIds = await Demand.distinct('centerId', { status: { $in: CANCELLABLE_STATUSES }, deleted: false, 'acceptedSwitches.0': { $exists: true } });
    const timeZones = await getCenterTimeZones(centerIds);
    const flagged = [];

    for (const centerId of centerIds) {
        // Tours supprimés compris : l'ancien id peut venir de l'un d'eux
        const rotations = await Rotation.find({ centerId }).populate('days').lean();
        const timeline = activationTimelineOf(rotations);
        const demands = await Demand.find({
            centerId,
            status: { $in: CANCELLABLE_STATUSES },
            deleted: false,
            'acceptedSwitches.0': { $exists: true },
            ...upcomingDemandFilter(todayIn(timeZones.get(String(centerId)))),
        }).lean();

        for (const demand of demands) {
            const day = posterDayOf(demand);
            const active = activationAt(timeline, day)?.rotation ?? null;
            const isActiveShift = (id) => Boolean(active?.days.some((shift) => sameId(shift._id, id)));
            const stale = demand.acceptedSwitches
                .filter((offer) => !isActiveShift(offer.shift))
                .map((offer) => {
                    const owners = rotations.filter((rotation) => rotation.days.some((shift) => sameId(shift._id, offer.shift)));
                    const [old] = owners;
                    const successor = owners.length === 1 && active && old.days.length === active.days.length
                        ? active.days[old.days.findIndex((shift) => sameId(shift._id, offer.shift))]
                        : null;
                    return { shift: String(offer.shift), successor: successor && successor.type !== 'rest' ? String(successor._id) : null };
                });
            if (stale.length) {
                flagged.push({ demandId: String(demand._id), centerId: String(centerId), day, type: demand.type, status: demand.status, stale });
            }
        }
    }
    return flagged;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
    await mongoose.connect(process.env.MONGO_URI);
    const flagged = await findStaleAcceptedSwitches();
    console.log(`Base « ${mongoose.connection.name} » : ${flagged.length} demande(s) avec une vacation acceptée hors du tour en vigueur (rien n'a été modifié)`);
    for (const row of flagged) console.log(JSON.stringify(row));
    await mongoose.disconnect();
    process.exitCode = flagged.length ? 1 : 0;
}
