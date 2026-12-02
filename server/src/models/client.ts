import { Schema, model } from 'mongoose';

const clientSchema = new Schema({
  name: { type: String, required: true, trim: true },
  key: { type: String, required: true, unique: true },
});

clientSchema.index({ name: 1 });

export const Client = model('Client', clientSchema);
