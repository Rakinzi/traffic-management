import { Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { HttpError } from '../errors.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { Car } from '../models/car.js';
import { Trip } from '../models/trip.js';
import { escapeRegex, paginated, parseListQuery } from '../services/pagination.js';

const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use HH:mm');
const MAX_TRIP_KM = 3000;
const MAX_ODOMETER = 2_000_000;
const num = z.number().finite().min(0);
// Mileage readings are whole kilometres and bounded, so one typo can't poison a car's odometer.
const odometer = z.number().int().min(0).max(MAX_ODOMETER);

const createSchema = z.object({
  carId: z.string().refine((v) => mongoose.isValidObjectId(v), 'Invalid car'),
  clientId: z.string().refine((v) => mongoose.isValidObjectId(v)).optional(),
  jobNumber: z.number().int().min(0).optional(),
  description: z.string().trim().max(1000).optional(),
  destination: z.string().trim().min(1).max(200),
  fuel: z.object({ mileage: num.optional(), amount: num.optional(), litres: num.optional() }).optional(),
  legs: z.array(z.object({ start: time, end: time })).max(2).optional(),
  startMileage: odometer.optional(),
  endMileage: odometer,
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});

export function tripsRouter(): Router {
  const router = Router();
  router.use(requireAuth);

  router.post('/', async (req, res) => {
    const parsed = createSchema.safeParse(req.body);
    if (!parsed.success) throw new HttpError(422, 'Invalid trip details');
    const d = parsed.data;

    const car = await Car.findById(d.carId);
    if (!car) throw new HttpError(404, 'Car not found');
    if (!car.isActive) throw new HttpError(409, 'That car is no longer available');

    const start = d.startMileage ?? car.currentMileage;
    if (start < car.currentMileage) {
      throw new HttpError(422, `Start mileage cannot be below the car's current reading (${car.currentMileage})`);
    }
    if (d.endMileage < start) throw new HttpError(422, 'End mileage cannot be below start mileage');
    if (d.endMileage - start > MAX_TRIP_KM) {
      throw new HttpError(422, `A single trip cannot exceed ${MAX_TRIP_KM} km; check the end mileage`);
    }

    // Conditional update: a concurrent deactivation or mileage change makes this miss.
    const advanced = await Car.findOneAndUpdate(
      { _id: car._id, isActive: true, currentMileage: { $lte: start } },
      { currentMileage: d.endMileage },
    );
    if (!advanced) throw new HttpError(409, 'The car changed while saving, please try again');

    try {
      const trip = await Trip.create({
        driverId: req.user!.id,
        carId: car._id,
        clientId: d.clientId,
        jobNumber: d.jobNumber,
        description: d.description,
        destination: d.destination,
        fuel: d.fuel,
        legs: d.legs ?? [],
        startMileage: start,
        endMileage: d.endMileage,
        date: d.date ? new Date(`${d.date}T00:00:00.000Z`) : new Date(),
      });
      res.status(201).json(trip);
    } catch (err) {
      await Car.updateOne({ _id: car._id, currentMileage: d.endMileage }, { currentMileage: car.currentMileage });
      throw err;
    }
  });

  router.get('/', requireRole('admin'), async (req, res) => {
    const { page, pageSize, q } = parseListQuery(req.query);
    const filter = q ? { destination: { $regex: escapeRegex(q), $options: 'i' } } : {};
    const [items, total, sums] = await Promise.all([
      Trip.find(filter)
        .sort({ date: -1, _id: -1 })
        .skip((page - 1) * pageSize)
        .limit(pageSize)
        .populate({ path: 'driverId', select: 'name' })
        .populate({ path: 'carId', select: 'name plate isActive' })
        .populate({ path: 'clientId', select: 'name' })
        .lean(),
      Trip.countDocuments(filter),
      Trip.aggregate([
        { $match: filter },
        { $group: { _id: null, distance: { $sum: { $subtract: ['$endMileage', '$startMileage'] } } } },
      ]),
    ]);
    const shaped = items.map(({ driverId, carId, clientId, ...t }) => ({ ...t, driver: driverId, car: carId, client: clientId }));
    res.json({ ...paginated(shaped, total, page, pageSize), totalMileage: sums[0]?.distance ?? 0 });
  });

  router.get('/mine', async (req, res) => {
    const { page, pageSize } = parseListQuery(req.query);
    const driverId = new mongoose.Types.ObjectId(req.user!.id);
    const [items, total, sums] = await Promise.all([
      Trip.find({ driverId })
        .sort({ date: -1, _id: -1 })
        .skip((page - 1) * pageSize)
        .limit(pageSize)
        .populate({ path: 'carId', select: 'name plate isActive' })
        .populate({ path: 'clientId', select: 'name' })
        .lean(),
      Trip.countDocuments({ driverId }),
      Trip.aggregate([
        { $match: { driverId } },
        { $group: { _id: null, distance: { $sum: { $subtract: ['$endMileage', '$startMileage'] } } } },
      ]),
    ]);
    const shaped = items.map(({ carId, clientId, ...t }) => ({ ...t, car: carId, client: clientId }));
    res.json({ ...paginated(shaped, total, page, pageSize), totalMileage: sums[0]?.distance ?? 0 });
  });

  return router;
}
