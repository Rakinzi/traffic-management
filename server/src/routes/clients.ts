import { Router } from 'express';
import { z } from 'zod';
import { HttpError } from '../errors.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { Client } from '../models/client.js';
import { clientKey } from '../services/clientKey.js';
import { escapeRegex, paginated, parseListQuery } from '../services/pagination.js';

const createSchema = z.object({ name: z.string().trim().min(1).max(150) });

export function clientsRouter(): Router {
  const router = Router();
  router.use(requireAuth);

  router.get('/', async (req, res) => {
    const { page, pageSize, q } = parseListQuery(req.query);
    const filter = q ? { name: new RegExp(escapeRegex(q), 'i') } : {};
    const [items, total] = await Promise.all([
      Client.find(filter)
        .sort({ name: 1 })
        .skip((page - 1) * pageSize)
        .limit(pageSize)
        .lean(),
      Client.countDocuments(filter),
    ]);
    res.json(paginated(items, total, page, pageSize));
  });

  router.post('/', requireRole('admin'), async (req, res) => {
    const parsed = createSchema.safeParse(req.body);
    if (!parsed.success) throw new HttpError(422, 'Invalid client name');
    try {
      const client = await Client.create({ name: parsed.data.name, key: clientKey(parsed.data.name) });
      res.status(201).json(client);
    } catch (err) {
      if ((err as { code?: number }).code === 11000) throw new HttpError(409, 'That client already exists');
      throw err;
    }
  });

  return router;
}
