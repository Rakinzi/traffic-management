import { Schema, model } from 'mongoose';

// Each photo is a file in the image store; the first one is the cover shown on cards.
const photoSchema = new Schema({ v: { type: Number, required: true } });

const carSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    plate: { type: String, required: true, unique: true, uppercase: true, trim: true },
    currentMileage: { type: Number, default: 0, min: 0 },
    isActive: { type: Boolean, default: true, index: true },
    photos: { type: [photoSchema], default: [] },
    // Set while the car has a cover photo, and changes whenever the cover does. Used to bust browser caches.
    imageVersion: { type: Number },
  },
  { timestamps: true },
);

carSchema.index({ name: 1, plate: 1 });
carSchema.index({ isActive: 1, name: 1, plate: 1 });

export const Car = model('Car', carSchema);
