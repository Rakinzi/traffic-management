import { Router } from 'express';
import mongoose from 'mongoose';
import { HttpError } from '../errors.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { Car } from '../models/car.js';
import { StatusChange } from '../models/statusChange.js';
import { Trip } from '../models/trip.js';
import { User } from '../models/user.js';

const distanceExpr = { $subtract: ['$endMileage', '$startMileage'] };

function monthBounds(now = new Date()) {
  const y = now.getUTCFullYear();
  const m = now.getUTCMonth();
  return {
    previous: new Date(Date.UTC(y, m - 1, 1)),
    start: new Date(Date.UTC(y, m, 1)),
    next: new Date(Date.UTC(y, m + 1, 1)),
  };
}

async function sumRange(from: Date, to: Date, extra: Record<string, unknown> = {}) {
  const [row] = await Trip.aggregate([
    { $match: { ...extra, date: { $gte: from, $lt: to } } },
    { $group: { _id: null, trips: { $sum: 1 }, distance: { $sum: distanceExpr } } },
  ]);
  return { trips: (row?.trips as number) ?? 0, distance: (row?.distance as number) ?? 0 };
}

interface SeriesPoint {
  trips: number;
  distance: number;
}

/** Sums trips by a date format ('%Y-%m-%d' or '%Y-%m', UTC) and returns zero-filled points for every key in order. */
async function series(format: string, keys: string[], from: Date, to: Date, extra: Record<string, unknown> = {}) {
  const rows = await Trip.aggregate([
    { $match: { ...extra, date: { $gte: from, $lt: to } } },
    { $group: { _id: { $dateToString: { format, date: '$date' } }, trips: { $sum: 1 }, distance: { $sum: distanceExpr } } },
  ]);
  const byKey = new Map<string, SeriesPoint>(rows.map((r) => [r._id as string, { trips: r.trips, distance: r.distance }]));
  return keys.map((key) => ({ key, trips: byKey.get(key)?.trips ?? 0, distance: byKey.get(key)?.distance ?? 0 }));
}

/** Every day of the current UTC month. */
function dailySeries(start: Date, next: Date) {
  const days = Math.round((next.getTime() - start.getTime()) / 86_400_000);
  const keys = Array.from({ length: days }, (_, i) => new Date(start.getTime() + i * 86_400_000).toISOString().slice(0, 10));
  return series('%Y-%m-%d', keys, start, next).then((pts) => pts.map(({ key, ...rest }) => ({ date: key, ...rest })));
}

/** The last 6 UTC months, oldest first, ending with the current one. */
function monthlySeries(now: Date, extra: Record<string, unknown> = {}) {
  const y = now.getUTCFullYear();
  const m = now.getUTCMonth();
  const starts = [5, 4, 3, 2, 1, 0].map((back) => new Date(Date.UTC(y, m - back, 1)));
  const keys = starts.map((d) => d.toISOString().slice(0, 7));
  return series('%Y-%m', keys, starts[0], new Date(Date.UTC(y, m + 1, 1)), extra).then((pts) =>
    pts.map(({ key, ...rest }) => ({ month: key, ...rest })),
  );
}

type TripDoc = {
  _id: mongoose.Types.ObjectId;
  date: Date;
  destination: string;
  startMileage: number;
  endMileage: number;
  driverId?: { name?: string } | null;
  carId?: { name?: string; plate?: string; isActive?: boolean } | null;
};

function tripRow(t: TripDoc) {
  return {
    id: String(t._id),
    date: t.date,
    destination: t.destination,
    distance: t.endMileage - t.startMileage,
    driver: { name: t.driverId?.name ?? 'Unknown' },
    car: {
      name: t.carId?.name ?? 'Unknown',
      plate: t.carId?.plate ?? '',
      isActive: t.carId?.isActive ?? false,
    },
  };
}

async function recentTrips(filter: Record<string, unknown>, limit: number) {
  const docs = await Trip.find(filter)
    .sort({ date: -1, _id: -1 })
    .limit(limit)
    .populate('driverId', 'name')
    .populate('carId', 'name plate isActive')
    .lean();
  return (docs as unknown as TripDoc[]).map(tripRow);
}

/** ?month=YYYY-MM picks the month on screen; absent means this month. A month in the future is a 422. */
function monthFromQuery(raw: unknown, now = new Date()): Date {
  if (raw === undefined || raw === '') return now;
  const m = typeof raw === 'string' ? /^(\d{4})-(0[1-9]|1[0-2])$/.exec(raw) : null;
  if (!m) throw new HttpError(422, 'month must look like 2026-12');
  const picked = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, 1));
  if (picked > new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1))) throw new HttpError(422, 'That month has not happened yet');
  return picked;
}

export function dashboardRouter(): Router {
  const router = Router();
  router.use(requireAuth);

  router.get('/admin', requireRole('admin'), async (req, res) => {
    const anchor = monthFromQuery(req.query.month);
    const { previous, start, next } = monthBounds(anchor);

    const [carsActive, carsInactive, driversActive, driversInactive, month, last, topCars, trips, changes, daily, monthly, anyTrip] =
      await Promise.all([
        Car.countDocuments({ isActive: true }),
        Car.countDocuments({ isActive: false }),
        User.countDocuments({ role: 'driver', isActive: true }),
        User.countDocuments({ role: 'driver', isActive: false }),
        sumRange(start, next),
        sumRange(previous, start),
        Trip.aggregate([
          { $match: { date: { $gte: start, $lt: next } } },
          { $group: { _id: '$carId', trips: { $sum: 1 }, distance: { $sum: distanceExpr } } },
          { $sort: { distance: -1 } },
          { $limit: 6 },
          { $lookup: { from: 'cars', localField: '_id', foreignField: '_id', as: 'car' } },
          { $unwind: '$car' },
          {
            $project: {
              _id: 0,
              id: '$_id',
              name: '$car.name',
              plate: '$car.plate',
              isActive: '$car.isActive',
              trips: 1,
              distance: 1,
            },
          },
        ]),
        recentTrips({}, 8),
        StatusChange.find().sort({ at: -1 }).limit(6).lean(),
        dailySeries(start, next),
        monthlySeries(anchor),
        Trip.exists({}),
      ]);

    const ids = (type: 'user' | 'car') => changes.filter((c) => c.entityType === type).map((c) => c.entityId);
    const actorIds = changes.map((c) => c.changedBy);
    const [users, cars] = await Promise.all([
      User.find({ _id: { $in: [...ids('user'), ...actorIds] } }, 'name').lean(),
      Car.find({ _id: { $in: ids('car') } }, 'name').lean(),
    ]);
    const userName = new Map(users.map((u) => [String(u._id), u.name]));
    const carName = new Map(cars.map((c) => [String(c._id), c.name]));

    res.json({
      period: anchor.toISOString().slice(0, 7),
      // The three steps of the "Set up your fleet" checklist, true once each has happened at least once.
      setup: { cars: carsActive + carsInactive > 0, drivers: driversActive + driversInactive > 0, trips: !!anyTrip },
      cars: { active: carsActive, inactive: carsInactive },
      drivers: { active: driversActive, inactive: driversInactive },
      month: { trips: month.trips, distance: month.distance, previousDistance: last.distance },
      topCars,
      daily,
      monthly,
      recentTrips: trips,
      recentChanges: changes.map((c) => ({
        id: String(c._id),
        entityType: c.entityType,
        entityName: (c.entityType === 'car' ? carName : userName).get(String(c.entityId)) ?? 'Unknown',
        active: c.active,
        reason: c.reason ?? null,
        at: c.at,
        changedBy: { name: userName.get(String(c.changedBy)) ?? 'Unknown' },
      })),
    });
  });

  router.get('/driver', async (req, res) => {
    const driverId = new mongoose.Types.ObjectId(req.user!.id);
    const { start, next } = monthBounds();
    const [month, all, recent, monthly] = await Promise.all([
      sumRange(start, next, { driverId }),
      sumRange(new Date(0), new Date(8.64e15), { driverId }),
      recentTrips({ driverId }, 5),
      monthlySeries(new Date(), { driverId }),
    ]);
    res.json({
      month,
      totalMileage: all.distance,
      lastTrip: recent[0] ?? null,
      monthly,
      recentTrips: recent,
    });
  });

  return router;
}
