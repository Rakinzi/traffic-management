import { Schema, model } from 'mongoose';

const carSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    plate: { type: String, required: true, unique: true, uppercase: true, trim: true },
    currentMileage: { type: Number, default: 0, min: 0 },
    isActive: { type: Boolean, default: true, index: true },
    // Set when a photo exists; the file itself lives in the image store. Used to bust browser caches.
    imageVersion: { type: Number },
  },
  { timestamps: true },
);

carSchema.index({ name: 1, plate: 1 });
carSchema.index({ isActive: 1, name: 1, plate: 1 });

export const Car = model('Car', carSchema);
