import express, { Router } from 'express';
import mongoose from 'mongoose';
import sharp from 'sharp';
import { z } from 'zod';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { Car } from '../models/car.js';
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
  return paginated(items, total, page, pageSize);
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
