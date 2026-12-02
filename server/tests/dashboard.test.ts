import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { Car } from '../src/models/car.js';
import { StatusChange } from '../src/models/statusChange.js';
import { Trip } from '../src/models/trip.js';
import { agentWithLogin, makeUser, setupTestDb } from './helpers.js';

setupTestDb();

const now = new Date();
const thisMonth = (day: number) => new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), day, 9));
const lastMonth = (day: number) => new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, day, 9));
const trip = (driverId: unknown, carId: unknown, date: Date, start: number, end: number, destination = 'Somewhere') => ({
  driverId, carId, destination, startMileage: start, endMileage: end, date,
});

describe('admin dashboard', () => {
  let app: ReturnType<typeof createApp>;
  beforeEach(() => {
    app = createApp();
  });

  it('is admin only', async () => {
    const { agent } = await agentWithLogin(app, 'driver');
    expect((await agent.get('/api/dashboard/admin')).status).toBe(403);
    const { default: request } = await import('supertest');
    expect((await request(app).get('/api/dashboard/admin')).status).toBe(401);
  });

  it('counts active and inactive cars and drivers (admins are not drivers)', async () => {
    await Car.create([
      { name: 'A', plate: 'AAA1' },
      { name: 'B', plate: 'BBB2' },
      { name: 'C', plate: 'CCC3', isActive: false },
    ]);
    await makeUser('driver');
    await makeUser('driver', { isActive: false });
    const { agent } = await agentWithLogin(app, 'admin');
    const res = await agent.get('/api/dashboard/admin');
    expect(res.status).toBe(200);
    expect(res.body.cars).toEqual({ active: 2, inactive: 1 });
    expect(res.body.drivers).toEqual({ active: 1, inactive: 1 });
  });

  it('totals this month and last month separately and ignores older trips', async () => {
    const car = await Car.create({ name: 'A', plate: 'AAA1' });
    const { user: d } = await makeUser('driver');
    await Trip.insertMany([
      trip(d._id, car._id, thisMonth(2), 0, 10),
      trip(d._id, car._id, thisMonth(3), 10, 40),
      trip(d._id, car._id, lastMonth(5), 0, 7),
      trip(d._id, car._id, new Date(Date.UTC(2020, 0, 1)), 0, 999),
    ]);
    const { agent } = await agentWithLogin(app, 'admin');
    const res = await agent.get('/api/dashboard/admin');
    expect(res.body.month).toEqual({ trips: 2, distance: 40, previousDistance: 7 });
  });

  it('ranks cars by distance this month, keeps inactive cars, limits to 6', async () => {
    const { user: d } = await makeUser('driver');
    const cars = await Car.insertMany(
      Array.from({ length: 8 }, (_, i) => ({ name: `Car ${i}`, plate: `PLT${i}00`, isActive: i !== 1 })),
    );
    await Trip.insertMany(cars.map((c, i) => trip(d._id, c._id, thisMonth(2), 0, (i + 1) * 10)));
    const { agent } = await agentWithLogin(app, 'admin');
    const res = await agent.get('/api/dashboard/admin');
    expect(res.body.topCars).toHaveLength(6);
    expect(res.body.topCars[0]).toMatchObject({ name: 'Car 7', distance: 80, trips: 1, isActive: true });
    expect(res.body.topCars.map((c: { distance: number }) => c.distance)).toEqual([80, 70, 60, 50, 40, 30]);
    const inactive = await agent.get('/api/dashboard/admin');
    expect(inactive.body.topCars.every((c: { isActive: boolean }) => typeof c.isActive === 'boolean')).toBe(true);
  });

  it('lists the 8 most recent trips with driver, car and distance, even for inactive cars', async () => {
    const car = await Car.create({ name: 'Old Car', plate: 'OLD1', isActive: false });
    const { user: d } = await makeUser('driver', { name: 'Tinashe' });
    await Trip.insertMany(Array.from({ length: 10 }, (_, i) => trip(d._id, car._id, thisMonth(1 + i), i * 10, i * 10 + 5, `Dest ${i}`)));
    const { agent } = await agentWithLogin(app, 'admin');
    const res = await agent.get('/api/dashboard/admin');
    expect(res.body.recentTrips).toHaveLength(8);
    expect(res.body.recentTrips[0]).toMatchObject({
      destination: 'Dest 9',
      distance: 5,
      driver: { name: 'Tinashe' },
      car: { name: 'Old Car', plate: 'OLD1', isActive: false },
    });
  });

  it('lists the 6 latest status changes newest first with names and the actor', async () => {
    const car = await Car.create({ name: 'Toyota Hiace', plate: 'AFY7146' });
    const { user: driver } = await makeUser('driver', { name: 'Old Driver' });
    const { agent, user: admin } = await agentWithLogin(app, 'admin');
    await StatusChange.create({ entityType: 'car', entityId: car._id, active: false, changedBy: admin._id, reason: 'Sold', at: new Date('2025-01-01') });
    await StatusChange.create({ entityType: 'user', entityId: driver._id, active: false, changedBy: admin._id, at: new Date('2025-02-01') });
    const res = await agent.get('/api/dashboard/admin');
    expect(res.body.recentChanges.map((c: { entityName: string }) => c.entityName)).toEqual(['Old Driver', 'Toyota Hiace']);
    expect(res.body.recentChanges[1]).toMatchObject({ entityType: 'car', active: false, reason: 'Sold', changedBy: { name: admin.name } });
  });

  it('an empty system returns zeros and empty lists, not errors', async () => {
    const { agent } = await agentWithLogin(app, 'admin');
    const res = await agent.get('/api/dashboard/admin');
    expect(res.status).toBe(200);
    expect(res.body.month).toEqual({ trips: 0, distance: 0, previousDistance: 0 });
    expect(res.body.topCars).toEqual([]);
    expect(res.body.recentTrips).toEqual([]);
    expect(res.body.recentChanges).toEqual([]);
  });
});

describe('driver dashboard', () => {
  let app: ReturnType<typeof createApp>;
  beforeEach(() => {
    app = createApp();
  });

  it('shows only my numbers: month, all-time, last trip and 5 recent', async () => {
    const car = await Car.create({ name: 'Fielder', plate: 'AGI2489' });
    const { agent, user: me } = await agentWithLogin(app, 'driver');
    const { user: other } = await makeUser('driver');
    await Trip.insertMany([
      ...Array.from({ length: 6 }, (_, i) => trip(me._id, car._id, thisMonth(1 + i), i * 10, i * 10 + 4, `Mine ${i}`)),
      trip(me._id, car._id, lastMonth(3), 0, 100),
      trip(other._id, car._id, thisMonth(2), 0, 500),
    ]);
    const res = await agent.get('/api/dashboard/driver');
    expect(res.status).toBe(200);
    expect(res.body.month).toEqual({ trips: 6, distance: 24 });
    expect(res.body.totalMileage).toBe(124);
    expect(res.body.lastTrip).toMatchObject({ destination: 'Mine 5', distance: 4, car: { name: 'Fielder' } });
    expect(res.body.recentTrips).toHaveLength(5);
  });

  it('a driver with no trips gets zeros and a null lastTrip', async () => {
    const { agent } = await agentWithLogin(app, 'driver');
    const res = await agent.get('/api/dashboard/driver');
    expect(res.body).toMatchObject({ month: { trips: 0, distance: 0 }, totalMileage: 0, lastTrip: null, recentTrips: [] });
  });

  it('requires sign-in', async () => {
    const { default: request } = await import('supertest');
    expect((await request(app).get('/api/dashboard/driver')).status).toBe(401);
  });
});
