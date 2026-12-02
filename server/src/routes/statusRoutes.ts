import type { Router } from 'express';
import { z } from 'zod';
import { HttpError } from '../errors.js';
import { requireRole } from '../middleware/auth.js';
import { history, setActive, type EntityType } from '../services/status.js';

const bodySchema = z.object({
  active: z.boolean(),
  reason: z.string().trim().max(500).optional(),
});

/** Adds PATCH /:id/status and GET /:id/history to a car or user router. */
export function addStatusRoutes(router: Router, entityType: EntityType, publicDoc: (doc: any) => unknown) {
  router.patch('/:id/status', requireRole('admin'), async (req, res) => {
    const parsed = bodySchema.safeParse(req.body);
    if (!parsed.success) throw new HttpError(422, 'Body must include a boolean "active"');
    const { doc } = await setActive(entityType, String(req.params.id), parsed.data.active, req.user!.id, parsed.data.reason);
    res.json(publicDoc(doc));
  });

  router.get('/:id/history', requireRole('admin'), async (req, res) => {
    res.json({ items: await history(entityType, String(req.params.id)) });
  });
}
