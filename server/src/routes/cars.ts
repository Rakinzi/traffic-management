import express, { Router } from 'express';
import mongoose from 'mongoose';
import sharp from 'sharp';
import { z } from 'zod';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { Car } from '../models/car.js';
import { Trip } from '../models/trip.js';
import { addStatusRoutes } from './statusRoutes.js';
import type { ImageStore } from '../services/imageStore.js';
import { escapeRegex, paginated, parseListQuery, statusFilter } from '../services/pagination.js';

const createSchema = z.object({
  name: z.string().trim().min(1).max(100),
  plate: z.string().trim().min(1).max(20),
  currentMileage: z.number().int().min(0).optional(),
});
const updateSchema = createSchema.partial();

function searchFilter(q: string) {
  if (!q) return {};
  const rx = new RegExp(escapeRegex(q), 'i');
  return { $or: [{ name: rx }, { plate: rx }] };
}

async function list(query: Record<string, unknown>, forceActive: boolean) {
  const { page, pageSize, q, status } = parseListQuery(query);
  const filter = { ...searchFilter(q), ...(forceActive ? { isActive: true } : statusFilter(status)) };
  const [items, total] = await Promise.all([
    Car.find(filter)
      .sort({ name: 1, plate: 1 })
      .skip((page - 1) * pageSize)
      .limit(pageSize)
      .lean(),
    Car.countDocuments(filter),
  ]);
  // One grouped query for the cars on this page, so each card can show how much the car is used.
  const usage = await Trip.aggregate([
    { $match: { carId: { $in: items.map((c) => c._id) } } },
    { $group: { _id: '$carId', tripCount: { $sum: 1 }, lastTripAt: { $max: '$date' } } },
  ]);
  const byCar = new Map(usage.map((u) => [String(u._id), u]));
  const withUsage = items.map((c) => ({
    ...c,
    tripCount: byCar.get(String(c._id))?.tripCount ?? 0,
    lastTripAt: byCar.get(String(c._id))?.lastTripAt ?? null,
  }));
  return paginated(withUsage, total, page, pageSize);
}

const imageKey = (id: string) => `cars/${id}.webp`;
const rawImage = express.raw({ type: () => true, limit: '12mb' });

export function carsRouter(imageStore: ImageStore): Router {
  const router = Router();
  router.use(requireAuth);

  router.get('/available', async (req, res) => {
    res.json(await list(req.query, true));
  });

  router.get('/', requireRole('admin'), async (req, res) => {
    res.json(await list(req.query, false));
  });

  router.post('/', requireRole('admin'), async (req, res) => {
    const parsed = createSchema.safeParse(req.body);
    if (!parsed.success) return void res.status(422).json({ error: 'Invalid car details' });
    try {
      const car = await Car.create(parsed.data);
      res.status(201).json(car);
    } catch (err) {
      if ((err as { code?: number }).code === 11000) {
        return void res.status(409).json({ error: 'A car with that plate already exists' });
      }
      throw err;
    }
  });

  router.patch('/:id', requireRole('admin'), async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) return void res.status(404).json({ error: 'Car not found' });
    const parsed = updateSchema.safeParse(req.body);
    if (!parsed.success) return void res.status(422).json({ error: 'Invalid car details' });
    // isActive is deliberately not editable here: use /status so a history entry is written.
    try {
      const car = await Car.findByIdAndUpdate(req.params.id, parsed.data, { returnDocument: 'after' });
      if (!car) return void res.status(404).json({ error: 'Car not found' });
      res.json(car);
    } catch (err) {
      if ((err as { code?: number }).code === 11000) {
        return void res.status(409).json({ error: 'A car with that plate already exists' });
      }
      throw err;
    }
  });

  // Everything the car page shows: totals for the whole car, plus recent trips (a driver sees only their own).
  router.get('/:id/summary', async (req, res) => {
    const id = String(req.params.id);
    const isAdmin = req.user!.role === 'admin';
    const car = mongoose.isValidObjectId(id) ? await Car.findById(id).lean() : null;
    if (!car || (!car.isActive && !isAdmin)) return void res.status(404).json({ error: 'Car not found' });
    const carId = car._id;
    const [totals, recent] = await Promise.all([
      Trip.aggregate([
        { $match: { carId } },
        {
          $group: {
            _id: null,
            trips: { $sum: 1 },
            totalKm: { $sum: { $subtract: ['$endMileage', '$startMileage'] } },
            lastTripAt: { $max: '$date' },
          },
        },
      ]),
      Trip.find(isAdmin ? { carId } : { carId, driverId: req.user!.id })
        .sort({ date: -1, _id: -1 })
        .limit(5)
        .populate({ path: 'driverId', select: 'name' })
        .populate({ path: 'clientId', select: 'name' })
        .lean(),
    ]);
    const stats = totals[0] ?? { trips: 0, totalKm: 0, lastTripAt: null };
    const recentTrips = recent.map(({ driverId, clientId, carId: _c, ...t }) => ({
      ...t,
      driver: driverId,
      client: clientId,
      car: { name: car.name, plate: car.plate, isActive: car.isActive },
    }));
    res.json({ car, stats: { trips: stats.trips, totalKm: stats.totalKm, lastTripAt: stats.lastTripAt }, recentTrips });
  });

  router.get('/:id/image', async (req, res) => {
    const id = String(req.params.id);
    const car = mongoose.isValidObjectId(id) ? await Car.findById(id).select('imageVersion').lean() : null;
    const data = car?.imageVersion ? await imageStore.get(imageKey(id)) : null;
    if (!data) return void res.status(404).json({ error: 'No photo for this car' });
    // The client appends ?v=imageVersion, so a long private cache is safe.
    res.set({ 'Content-Type': 'image/webp', 'Cache-Control': 'private, max-age=86400' }).send(data);
  });

  router.put('/:id/image', requireRole('admin'), rawImage, async (req, res) => {
    const id = String(req.params.id);
    if (!mongoose.isValidObjectId(id) || !(await Car.exists({ _id: id }))) return void res.status(404).json({ error: 'Car not found' });
    if (!Buffer.isBuffer(req.body) || req.body.length === 0) return void res.status(422).json({ error: 'Choose a photo to upload' });
    let webp: Buffer;
    try {
      // rotate() applies the camera orientation; re-encoding also drops EXIF such as GPS position.
      webp = await sharp(req.body).rotate().resize({ width: 960, height: 960, fit: 'inside', withoutEnlargement: true }).webp({ quality: 80 }).toBuffer();
    } catch {
      return void res.status(422).json({ error: 'That file is not a usable image. Use a JPEG, PNG or WebP photo.' });
    }
    await imageStore.put(imageKey(id), webp);
    const car = await Car.findByIdAndUpdate(id, { imageVersion: Date.now() }, { returnDocument: 'after' });
    res.json(car);
  });

  router.delete('/:id/image', requireRole('admin'), async (req, res) => {
    const id = String(req.params.id);
    if (!mongoose.isValidObjectId(id) || !(await Car.exists({ _id: id }))) return void res.status(404).json({ error: 'Car not found' });
    await imageStore.remove(imageKey(id));
    await Car.updateOne({ _id: id }, { $unset: { imageVersion: 1 } });
    res.status(204).end();
  });

  addStatusRoutes(router, 'car', (doc) => doc);
  return router;
}
