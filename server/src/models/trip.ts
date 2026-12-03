import { Schema, model } from 'mongoose';

const legSchema = new Schema({ start: String, end: String }, { _id: false });

const tripSchema = new Schema(
  {
    driverId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    carId: { type: Schema.Types.ObjectId, ref: 'Car', required: true },
    clientId: { type: Schema.Types.ObjectId, ref: 'Client' },
    jobNumber: { type: Number },
    description: { type: String, trim: true },
    destination: { type: String, required: true, trim: true },
    // Where the destination is on the map. Optional: trips recorded before maps were added have none.
    location: { type: new Schema({ lat: Number, lon: Number }, { _id: false }) },
    // Where the trip started (the driver's phone location), so the route to the destination can be drawn later.
    origin: { type: new Schema({ lat: Number, lon: Number }, { _id: false }) },
    fuel: {
      mileage: Number,
      amount: Number,
      litres: Number,
    },
    legs: { type: [legSchema], default: [] },
    startMileage: { type: Number, required: true, min: 0 },
    endMileage: { type: Number, required: true, min: 0 },
    date: { type: Date, required: true },
  },
  { timestamps: true },
);
tripSchema.index({ driverId: 1, date: -1, _id: -1 });
tripSchema.index({ date: 1 });
tripSchema.index({ carId: 1, date: -1 });

export const Trip = model('Trip', tripSchema);
