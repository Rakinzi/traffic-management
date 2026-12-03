import express, { Router } from 'express';
import mongoose from 'mongoose';
import sharp from 'sharp';
import { z } from 'zod';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { Car } from '../models/car.js';
import { Trip } from '../models/trip.js';
import { MAX_PHOTOS, photoKey } from '../services/carPhotos.js';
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
  // Counts for the All / Active / Inactive chips: they follow the search but not the status chip, so they stay put while you switch.
  const [items, total, byStatus] = await Promise.all([
    Car.find(filter)
      .sort({ name: 1, plate: 1 })
      .skip((page - 1) * pageSize)
      .limit(pageSize)
      .lean(),
    Car.countDocuments(filter),
    forceActive
      ? []
      : Car.aggregate<{ _id: boolean; n: number }>([{ $match: searchFilter(q) }, { $group: { _id: '$isActive', n: { $sum: 1 } } }]),
  ]);
  const active = byStatus.find((g) => g._id === true)?.n ?? 0;
  const inactive = byStatus.find((g) => g._id === false)?.n ?? 0;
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
  // Only the admin list reports counts: the driver-facing list must not reveal how many cars are inactive.
  return forceActive
    ? paginated(withUsage, total, page, pageSize)
    : { ...paginated(withUsage, total, page, pageSize), counts: { all: active + inactive, active, inactive } };
}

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
      car: { _id: car._id, name: car.name, plate: car.plate, isActive: car.isActive, imageVersion: car.imageVersion, photos: car.photos },
    }));
    res.json({ car, stats: { trips: stats.trips, totalKm: stats.totalKm, lastTripAt: stats.lastTripAt }, recentTrips });
  });

  const findCar = async (id: string) => (mongoose.isValidObjectId(id) ? Car.findById(id) : null);

  // The cover photo, used by cards. The client appends ?v=imageVersion, so a long private cache is safe.
  router.get('/:id/image', async (req, res) => {
    const id = String(req.params.id);
    const car = await findCar(id);
    const cover = car?.photos[0];
    const data = cover ? await imageStore.get(photoKey(id, String(cover._id))) : null;
    if (!data) return void res.status(404).json({ error: 'No photo for this car' });
    res.set({ 'Content-Type': 'image/webp', 'Cache-Control': 'private, max-age=86400' }).send(data);
  });

  router.get('/:id/photos/:photoId', async (req, res) => {
    const id = String(req.params.id);
    const photoId = String(req.params.photoId);
    const car = await findCar(id);
    const known = mongoose.isValidObjectId(photoId) && car?.photos.some((p) => String(p._id) === photoId);
    const data = known ? await imageStore.get(photoKey(id, photoId)) : null;
    if (!data) return void res.status(404).json({ error: 'Photo not found' });
    // A photo's file never changes, so it can be cached for good.
    res.set({ 'Content-Type': 'image/webp', 'Cache-Control': 'private, max-age=31536000, immutable' }).send(data);
  });

  router.post('/:id/photos', requireRole('admin'), rawImage, async (req, res) => {
    const id = String(req.params.id);
    if (!(await findCar(id))) return void res.status(404).json({ error: 'Car not found' });
    if (!Buffer.isBuffer(req.body) || req.body.length === 0) return void res.status(422).json({ error: 'Choose a photo to upload' });
    let webp: Buffer;
    try {
      // rotate() applies the camera orientation; re-encoding also drops EXIF such as GPS position.
      webp = await sharp(req.body).rotate().resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true }).webp({ quality: 80 }).toBuffer();
    } catch {
      return void res.status(422).json({ error: 'That file is not a usable image. Use a JPEG, PNG or WebP photo.' });
    }
    const photoId = new mongoose.Types.ObjectId();
    const now = Date.now();
    // Conditional on there being room, so two uploads racing cannot pass the limit.
    const car = await Car.findOneAndUpdate(
      { _id: id, [`photos.${MAX_PHOTOS - 1}`]: { $exists: false } },
      { $push: { photos: { _id: photoId, v: now } } },
      { returnDocument: 'after' },
    );
    if (!car) return void res.status(409).json({ error: `A car can have up to ${MAX_PHOTOS} photos. Remove one to add another.` });
    try {
      await imageStore.put(photoKey(id, String(photoId)), webp);
    } catch (err) {
      await Car.updateOne({ _id: id }, { $pull: { photos: { _id: photoId } } });
      throw err;
    }
    if (car.photos.length === 1) {
      car.imageVersion = now;
      await car.save();
    }
    res.status(201).json(car);
  });

  router.patch('/:id/photos/:photoId/cover', requireRole('admin'), async (req, res) => {
    const id = String(req.params.id);
    const photoId = String(req.params.photoId);
    const car = await findCar(id);
    const index = car ? car.photos.findIndex((p) => String(p._id) === photoId) : -1;
    if (!car || index < 0) return void res.status(404).json({ error: 'Photo not found' });
    if (index > 0) {
      const [chosen] = car.photos.splice(index, 1);
      car.photos.unshift(chosen);
      car.imageVersion = Date.now();
      await car.save();
    }
    res.json(car);
  });

  router.delete('/:id/photos/:photoId', requireRole('admin'), async (req, res) => {
    const id = String(req.params.id);
    const photoId = String(req.params.photoId);
    const car = await findCar(id);
    const index = car ? car.photos.findIndex((p) => String(p._id) === photoId) : -1;
    if (!car || index < 0) return void res.status(404).json({ error: 'Photo not found' });
    car.photos.splice(index, 1);
    // Removing the cover promotes the next photo, which changes what cards show.
    if (index === 0) car.imageVersion = car.photos.length ? Date.now() : undefined;
    await car.save();
    await imageStore.remove(photoKey(id, photoId));
    res.json(car);
  });

  addStatusRoutes(router, 'car', (doc) => doc);
  return router;
}
