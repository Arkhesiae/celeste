import mongoose from 'mongoose';
import { sameId } from '../utils/ids.js';

const AdminValueSchema = new mongoose.Schema({
  centerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Center', required: true },
  mode: {
    type: String,
    enum: ['static', 'dynamic'],
    default: 'static',
  },
  value: mongoose.Schema.Types.Mixed, // static number OR config object for dynamic
  updatedAt: { type: Date, default: Date.now },
});

const RuleSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
    },
    description: {
      type: String,
    },
    locked: { type: Boolean, default: false },
    defaultValue: {
      type: mongoose.Schema.Types.Mixed, // can store any type
      required: true,
    },
    adminValues: [AdminValueSchema],
  },
  {
    timestamps: true,
  },
);

RuleSchema.methods.getValueForCenter = function (centerId) {
  if (this.locked) return this.defaultValue;
  const override = this.adminValues.find((v) => sameId(v.centerId, centerId));
  return override ? override.value : this.defaultValue;
};

const Rule = mongoose.model('Rule', RuleSchema);

export default Rule;
