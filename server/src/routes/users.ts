import argon2 from 'argon2';
import { Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { HttpError } from '../errors.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { StatusChange } from '../models/statusChange.js';
import { Trip } from '../models/trip.js';
import { User } from '../models/user.js';
import { escapeRegex, paginated, parseListQuery, statusFilter } from '../services/pagination.js';
import { addStatusRoutes } from './statusRoutes.js';

export function publicUser(u: any) {
  return {
    _id: String(u._id),
    name: u.name,
    username: u.username,
    email: u.email,
    role: u.role,
    isActive: u.isActive,
    mustChangePassword: u.mustChangePassword,
    createdAt: u.createdAt,
  };
}

const createSchema = z.object({
  name: z.string().trim().min(1).max(100),
  username: z.string().trim().toLowerCase().min(3).max(50).regex(/^[^@\s]+$/, 'No @ or spaces'),
  email: z.string().trim().toLowerCase().email().optional(),
  password: z.string().min(8).max(200),
  role: z.enum(['driver', 'admin']).default('driver'),
});
const updateSchema = z.object({
  name: z.string().trim().min(1).max(100).optional(),
  email: z.string().trim().toLowerCase().email().optional(),
  role: z.enum(['driver', 'admin']).optional(),
});
const resetSchema = z.object({ password: z.string().min(8).max(200) });

export function usersRouter(): Router {
  const router = Router();
  router.use(requireAuth, requireRole('admin'));

  router.get('/', async (req, res) => {
    const { page, pageSize, q, status } = parseListQuery(req.query);
    const search = q
      ? (() => {
          const rx = new RegExp(escapeRegex(q), 'i');
          return { $or: [{ name: rx }, { username: rx }, { email: rx }] };
        })()
      : {};
    const role = req.query.role === 'driver' || req.query.role === 'admin' ? { role: req.query.role } : {};
    const filter: Record<string, unknown> = { ...search, ...role, ...statusFilter(status) };
    // Counts for the All / Active / Inactive tabs follow the search and role but not the status tab, so they stay put.
    const [items, total, byStatus] = await Promise.all([
      User.find(filter)
        .sort({ name: 1 })
        .skip((page - 1) * pageSize)
        .limit(pageSize)
        .lean(),
      User.countDocuments(filter),
      User.aggregate<{ _id: boolean; n: number }>([{ $match: { ...search, ...role } }, { $group: { _id: '$isActive', n: { $sum: 1 } } }]),
    ]);
    // Trips and distance for the people on this page, from one grouped query.
    const usage = await Trip.aggregate<{ _id: mongoose.Types.ObjectId; trips: number; km: number }>([
      { $match: { driverId: { $in: items.map((u) => u._id) } } },
      { $group: { _id: '$driverId', trips: { $sum: 1 }, km: { $sum: { $subtract: ['$endMileage', '$startMileage'] } } } },
    ]);
    const byUser = new Map(usage.map((u) => [String(u._id), u]));
    const active = byStatus.find((g) => g._id === true)?.n ?? 0;
    const inactive = byStatus.find((g) => g._id === false)?.n ?? 0;
    res.json({
      ...paginated(
        items.map((u) => ({ ...publicUser(u), tripCount: byUser.get(String(u._id))?.trips ?? 0, totalKm: byUser.get(String(u._id))?.km ?? 0 })),
        total,
        page,
        pageSize,
      ),
      counts: { all: active + inactive, active, inactive },
    });
  });

  router.post('/', async (req, res) => {
    const parsed = createSchema.safeParse(req.body);
    if (!parsed.success) throw new HttpError(422, 'Invalid user details');
    const { password, ...rest } = parsed.data;
    try {
      const user = await User.create({
        ...rest,
        passwordHash: await argon2.hash(password),
        mustChangePassword: true,
      });
      res.status(201).json(publicUser(user));
    } catch (err) {
      if ((err as { code?: number }).code === 11000) throw new HttpError(409, 'That username or email is already in use');
      throw err;
    }
  });

  router.patch('/:id', async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) throw new HttpError(404, 'User not found');
    const parsed = updateSchema.safeParse(req.body);
    if (!parsed.success) throw new HttpError(422, 'Invalid user details');
    // The caller is always an active admin, so as long as they cannot change their own role,
    // changing anyone else's can never leave the system without an active administrator.
    const { role, ...fields } = parsed.data;
    const roleChange = role !== undefined;
    if (roleChange && String(req.user!.id) === req.params.id) throw new HttpError(409, 'You cannot change your own role');
    try {
      const user = await User.findOneAndUpdate(
        { _id: req.params.id },
        roleChange ? { ...fields, role, $inc: { tokenVersion: 1 } } : fields,
        { returnDocument: 'after' },
      );
      if (!user) throw new HttpError(404, 'User not found');
      res.json(publicUser(user));
    } catch (err) {
      if ((err as { code?: number }).code === 11000) throw new HttpError(409, 'That email is already in use');
      throw err;
    }
  });

  router.post('/:id/reset-password', async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) throw new HttpError(404, 'User not found');
    const parsed = resetSchema.safeParse(req.body);
    if (!parsed.success) throw new HttpError(422, 'Password must be at least 8 characters');
    const user = await User.findByIdAndUpdate(req.params.id, {
      passwordHash: await argon2.hash(parsed.data.password),
      mustChangePassword: true,
      $inc: { tokenVersion: 1 },
    });
    if (!user) throw new HttpError(404, 'User not found');
    res.json({ ok: true });
  });

  // Permanent delete is only for accounts that never recorded a trip (for example one made by mistake).
  // Anyone with history must be deactivated instead, so reports keep their totals.
  router.delete('/:id', async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) throw new HttpError(404, 'User not found');
    if (String(req.user!.id) === req.params.id) throw new HttpError(409, 'You cannot delete your own account');
    if (!(await User.exists({ _id: req.params.id }))) throw new HttpError(404, 'User not found');
    if (await Trip.exists({ driverId: req.params.id })) {
      throw new HttpError(409, 'This person has recorded trips, so they cannot be deleted. Deactivate them instead to keep the history.');
    }
    await User.deleteOne({ _id: req.params.id });
    await StatusChange.deleteMany({ entityType: 'user', entityId: req.params.id });
    res.status(204).end();
  });

  addStatusRoutes(router, 'user', publicUser);
  return router;
}
