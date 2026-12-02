import { Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { Car } from '../models/car.js';
import { addStatusRoutes } from './statusRoutes.js';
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

export function carsRouter(): Router {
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
      const car = await Car.findByIdAndUpdate(req.params.id, parsed.data, { new: true });
      if (!car) return void res.status(404).json({ error: 'Car not found' });
      res.json(car);
    } catch (err) {
      if ((err as { code?: number }).code === 11000) {
        return void res.status(409).json({ error: 'A car with that plate already exists' });
      }
      throw err;
    }
  });

  addStatusRoutes(router, 'car', (doc) => doc);
  return router;
}
