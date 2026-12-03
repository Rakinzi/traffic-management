import { Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { HttpError } from '../errors.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { Car } from '../models/car.js';
import { Trip } from '../models/trip.js';
import { User } from '../models/user.js';
import { renderMyTripsPdf } from '../services/myTripsPdf.js';
import { escapeRegex, paginated, parseListQuery } from '../services/pagination.js';

const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use HH:mm');
const MAX_TRIP_KM = 3000;
const MAX_ODOMETER = 2_000_000;
const num = z.number().finite().min(0);
// Mileage readings are whole kilometres and bounded, so one typo can't poison a car's odometer.
const odometer = z.number().int().min(0).max(MAX_ODOMETER);

const point = z.object({ lat: z.number().finite().min(-90).max(90), lon: z.number().finite().min(-180).max(180) });

const createSchema = z.object({
  carId: z.string().refine((v) => mongoose.isValidObjectId(v), 'Invalid car'),
  clientId: z.string().refine((v) => mongoose.isValidObjectId(v)).optional(),
  jobNumber: z.number().int().min(0).optional(),
  description: z.string().trim().max(1000).optional(),
  destination: z.string().trim().min(1).max(200),
  location: point.optional(),
  origin: point.optional(),
  fuel: z.object({ mileage: num.optional(), amount: num.optional(), litres: num.optional() }).optional(),
  legs: z.array(z.object({ start: time, end: time })).max(2).optional(),
  startMileage: odometer.optional(),
  endMileage: odometer,
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});

/** Optional ?carId= filter. A malformed id is a 422, not an empty list. */
function carFilter(query: unknown): { carId?: mongoose.Types.ObjectId } {
  const raw = (query as { carId?: unknown }).carId;
  if (raw === undefined || raw === '') return {};
  if (typeof raw !== 'string' || !mongoose.isValidObjectId(raw)) throw new HttpError(422, 'Invalid car');
  return { carId: new mongoose.Types.ObjectId(raw) };
}

/** The cars that appear in the matching trips, for the filter dropdown (inactive cars included). */
async function carsWithTrips(match: Record<string, unknown>) {
  const ids = await Trip.distinct('carId', match);
  return Car.find({ _id: { $in: ids } }, 'name plate isActive').sort({ name: 1 }).lean();
}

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
        location: d.location,
        origin: d.origin,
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
    const filter = { ...carFilter(req.query), ...(q ? { destination: { $regex: escapeRegex(q), $options: 'i' } } : {}) };
    const [items, total, sums] = await Promise.all([
      Trip.find(filter)
        .sort({ date: -1, _id: -1 })
        .skip((page - 1) * pageSize)
        .limit(pageSize)
        .populate({ path: 'driverId', select: 'name' })
        .populate({ path: 'carId', select: 'name plate isActive imageVersion photos' })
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

  router.get('/cars', requireRole('admin'), async (_req, res) => {
    res.json(await carsWithTrips({}));
  });

  router.get('/mine/cars', async (req, res) => {
    res.json(await carsWithTrips({ driverId: new mongoose.Types.ObjectId(req.user!.id) }));
  });

  router.get('/mine', async (req, res) => {
    const { page, pageSize } = parseListQuery(req.query);
    const driverId = new mongoose.Types.ObjectId(req.user!.id);
    const mine = { driverId, ...carFilter(req.query) };
    const [items, total, sums] = await Promise.all([
      Trip.find(mine)
        .sort({ date: -1, _id: -1 })
        .skip((page - 1) * pageSize)
        .limit(pageSize)
        .populate({ path: 'carId', select: 'name plate isActive imageVersion photos' })
        .populate({ path: 'clientId', select: 'name' })
        .lean(),
      Trip.countDocuments(mine),
      Trip.aggregate([
        { $match: mine },
        { $group: { _id: null, distance: { $sum: { $subtract: ['$endMileage', '$startMileage'] } } } },
      ]),
    ]);
    const shaped = items.map(({ carId, clientId, ...t }) => ({ ...t, car: carId, client: clientId }));
    res.json({ ...paginated(shaped, total, page, pageSize), totalMileage: sums[0]?.distance ?? 0 });
  });

  // A driver's own trips in a date range, as a PDF. Always scoped to the caller; there is no driver parameter.
  router.get('/mine.pdf', async (req, res) => {
    const parsed = z
      .object({ from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) })
      .safeParse(req.query);
    if (!parsed.success) throw new HttpError(422, 'Provide from and to (YYYY-MM-DD)');
    const { from, to } = parsed.data;
    const start = new Date(`${from}T00:00:00.000Z`);
    const end = new Date(`${to}T00:00:00.000Z`);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) throw new HttpError(422, 'Invalid date');
    if (start > end) throw new HttpError(422, 'The start date must not be after the end date');
    if ((end.getTime() - start.getTime()) / 86_400_000 + 1 > 366) throw new HttpError(422, 'Date range cannot exceed 366 days');

    const driverId = new mongoose.Types.ObjectId(req.user!.id);
    const [trips, me] = await Promise.all([
      Trip.find({ driverId, ...carFilter(req.query), date: { $gte: start, $lt: new Date(end.getTime() + 86_400_000) } })
        .sort({ date: -1, _id: -1 })
        .populate({ path: 'carId', select: 'name plate' })
        .lean(),
      User.findById(driverId, 'name').lean(),
    ]);
    const pdf = await renderMyTripsPdf({
      rows: trips.map((t) => {
        const car = t.carId as unknown as { name?: string; plate?: string } | null;
        return { date: t.date, car: car?.name ?? 'Unknown car', plate: car?.plate ?? '', destination: t.destination, distance: t.endMileage - t.startMileage };
      }),
      from,
      to,
      driver: me?.name ?? 'Driver',
      generatedAt: new Date(),
    });
    res
      .set({
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="my-trips-${from}-to-${to}.pdf"`,
        'Cache-Control': 'no-store',
      })
      .send(pdf);
  });

  return router;
}
