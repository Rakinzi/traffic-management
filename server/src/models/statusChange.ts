import { Schema, model } from 'mongoose';

const statusChangeSchema = new Schema({
  entityType: { type: String, enum: ['user', 'car'], required: true },
  entityId: { type: Schema.Types.ObjectId, required: true },
  active: { type: Boolean, required: true },
  changedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  reason: { type: String, trim: true, maxlength: 500 },
  at: { type: Date, default: Date.now },
});
statusChangeSchema.index({ entityType: 1, entityId: 1, at: -1 });
statusChangeSchema.index({ at: -1 });

export const StatusChange = model('StatusChange', statusChangeSchema);
