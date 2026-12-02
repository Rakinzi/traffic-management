import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { Car } from '../src/models/car.js';
import { Trip } from '../src/models/trip.js';
import { agentWithLogin, makeUser, setupTestDb } from './helpers.js';

setupTestDb();

const now = new Date();
const at = (monthsBack: number, day: number) => new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - monthsBack, day, 9));
const trip = (driverId: unknown, carId: unknown, date: Date, start: number, end: number) => ({
  driverId, carId, destination: 'Somewhere', startMileage: start, endMileage: end, date,
});
const daysInMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 0)).getUTCDate();

describe('dashboard chart series', () => {
  let app: ReturnType<typeof createApp>;
  beforeEach(() => {
    app = createApp();
  });

  it('admin daily series covers every day of this month, zero-filled, summing trips per day', async () => {
    const car = await Car.create({ name: 'A', plate: 'AAA1' });
    const { user: d } = await makeUser('driver');
    await Trip.insertMany([
      trip(d._id, car._id, at(0, 2), 0, 10),
      trip(d._id, car._id, at(0, 2), 10, 40),
      trip(d._id, car._id, at(0, 5), 40, 45),
      trip(d._id, car._id, at(1, 5), 45, 999),
    ]);
    const { agent } = await agentWithLogin(app, 'admin');
    const { daily } = (await agent.get('/api/dashboard/admin')).body;
    expect(daily).toHaveLength(daysInMonth);
    expect(daily[0].date).toMatch(/-01$/);
    expect(daily[1]).toMatchObject({ distance: 40, trips: 2 });
    expect(daily[4]).toMatchObject({ distance: 5, trips: 1 });
    expect(daily[2]).toMatchObject({ distance: 0, trips: 0 });
  });

  it('admin monthly series is the last 6 months oldest first, ending with this month', async () => {
    const car = await Car.create({ name: 'A', plate: 'AAA1' });
    const { user: d } = await makeUser('driver');
    await Trip.insertMany([
      trip(d._id, car._id, at(0, 3), 0, 10),
      trip(d._id, car._id, at(2, 3), 10, 70),
      trip(d._id, car._id, at(9, 3), 70, 5000),
    ]);
    const { agent } = await agentWithLogin(app, 'admin');
    const { monthly } = (await agent.get('/api/dashboard/admin')).body;
    expect(monthly).toHaveLength(6);
    const key = (back: number) => at(back, 1).toISOString().slice(0, 7);
    expect(monthly.map((m: { month: string }) => m.month)).toEqual([5, 4, 3, 2, 1, 0].map(key));
    expect(monthly[5]).toMatchObject({ distance: 10, trips: 1 });
    expect(monthly[3]).toMatchObject({ distance: 60, trips: 1 });
    expect(monthly[0].distance).toBe(0);
  });

  it('driver monthly series counts only my trips', async () => {
    const car = await Car.create({ name: 'A', plate: 'AAA1' });
    const { agent, user } = await agentWithLogin(app, 'driver');
    const { user: other } = await makeUser('driver');
    await Trip.insertMany([
      trip(user._id, car._id, at(0, 3), 0, 25),
      trip(other._id, car._id, at(0, 4), 25, 500),
    ]);
    const { monthly } = (await agent.get('/api/dashboard/driver')).body;
    expect(monthly).toHaveLength(6);
    expect(monthly[5]).toMatchObject({ distance: 25, trips: 1 });
  });
});
