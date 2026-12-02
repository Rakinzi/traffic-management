import { Router } from 'express';
import { z } from 'zod';
import { HttpError } from '../errors.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { Trip } from '../models/trip.js';
import { User } from '../models/user.js';
import { renderMileagePdf } from '../services/mileagePdf.js';

const DAY = 86_400_000;
const MAX_DAYS = 366;

const querySchema = z.object({
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  groupBy: z.enum(['driver', 'car']),
});

export function reportsRouter(): Router {
  const router = Router();
  router.use(requireAuth, requireRole('admin'));

  async function loadMileage(query: unknown) {
    const parsed = querySchema.safeParse(query);
    if (!parsed.success) throw new HttpError(422, 'Provide from, to (YYYY-MM-DD) and groupBy=driver|car');
    const from = new Date(`${parsed.data.from}T00:00:00.000Z`);
    const toInclusive = new Date(`${parsed.data.to}T00:00:00.000Z`);
    if (Number.isNaN(from.getTime()) || Number.isNaN(toInclusive.getTime())) throw new HttpError(422, 'Invalid date');
    if (from > toInclusive) throw new HttpError(422, 'The start date must not be after the end date');
    if ((toInclusive.getTime() - from.getTime()) / DAY + 1 > MAX_DAYS) {
      throw new HttpError(422, `Date range cannot exceed ${MAX_DAYS} days`);
    }
    const toExclusive = new Date(toInclusive.getTime() + DAY);

    const byCar = parsed.data.groupBy === 'car';
    const rows = await Trip.aggregate([
      { $match: { date: { $gte: from, $lt: toExclusive } } },
      {
        $group: {
          _id: byCar ? '$carId' : '$driverId',
          trips: { $sum: 1 },
          distance: { $sum: { $subtract: ['$endMileage', '$startMileage'] } },
        },
      },
      { $lookup: { from: byCar ? 'cars' : 'users', localField: '_id', foreignField: '_id', as: 'entity' } },
      { $unwind: '$entity' },
      {
        $project: {
          _id: 0,
          id: '$_id',
          name: '$entity.name',
          ...(byCar ? { plate: '$entity.plate' } : { username: '$entity.username' }),
          isActive: '$entity.isActive',
          trips: 1,
          distance: 1,
        },
      },
      { $sort: { distance: -1, name: 1 } },
    ]);
    return { rows, ...parsed.data };
  }

  router.get('/mileage', async (req, res) => {
    res.json((await loadMileage(req.query)).rows);
  });

  router.get('/mileage.pdf', async (req, res) => {
    const { rows, from, to, groupBy } = await loadMileage(req.query);
    const admin = await User.findById(req.user!.id, 'name').lean();
    const pdf = await renderMileagePdf({
      rows: rows.map((r) => ({ ...r, id: String(r.id) })),
      from,
      to,
      groupBy,
      generatedBy: admin?.name ?? 'an administrator',
      generatedAt: new Date(),
    });
    res
      .set({
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="mileage-by-${groupBy}-${from}-to-${to}.pdf"`,
        'Cache-Control': 'no-store',
      })
      .send(pdf);
  });

  return router;
}
