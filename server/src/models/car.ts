import { Schema, model } from 'mongoose';

const carSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    plate: { type: String, required: true, unique: true, uppercase: true, trim: true },
    currentMileage: { type: Number, default: 0, min: 0 },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true },
);

export const Car = model('Car', carSchema);
