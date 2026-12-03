import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { Car } from '../src/models/car.js';
import { Trip } from '../src/models/trip.js';
import { agentWithLogin, makeUser, setupTestDb } from './helpers.js';

setupTestDb();

describe('admin dashboard month and setup', () => {
  let app: ReturnType<typeof createApp>;
  beforeEach(() => {
    app = createApp();
  });

  const trip = (driverId: unknown, carId: unknown, date: string, km: number) => ({
    driverId, carId, destination: 'X', startMileage: 0, endMileage: km, date: new Date(`${date}T00:00:00Z`),
  });

  it('reports the setup steps as they happen', async () => {
    const { agent } = await agentWithLogin(app, 'admin');
    expect((await agent.get('/api/dashboard/admin')).body.setup).toEqual({ cars: false, drivers: false, trips: false });
    const car = await Car.create({ name: 'Hilux', plate: 'AAA1' });
    expect((await agent.get('/api/dashboard/admin')).body.setup).toEqual({ cars: true, drivers: false, trips: false });
    const { user: driver } = await makeUser('driver');
    await Trip.create(trip(driver._id, car._id, "2026-01-05", 10) as never);
    expect((await agent.get('/api/dashboard/admin')).body.setup).toEqual({ cars: true, drivers: true, trips: true });
  });

  it('shows the month that was asked for: its totals, its days and the 6 months ending in it', async () => {
    const { agent } = await agentWithLogin(app, 'admin');
    const car = await Car.create({ name: 'Hilux', plate: 'AAA1' });
    const { user: driver } = await makeUser('driver');
    await Trip.insertMany([trip(driver._id, car._id, '2025-03-10', 40), trip(driver._id, car._id, '2025-03-11', 10), trip(driver._id, car._id, '2025-02-01', 7)]);
    const res = await agent.get('/api/dashboard/admin?month=2025-03');
    expect(res.status).toBe(200);
    expect(res.body.period).toBe('2025-03');
    expect(res.body.month).toEqual({ trips: 2, distance: 50, previousDistance: 7 });
    expect(res.body.daily).toHaveLength(31);
    expect(res.body.monthly.map((m: { month: string }) => m.month)).toEqual(['2024-10', '2024-11', '2024-12', '2025-01', '2025-02', '2025-03']);
    expect(res.body.topCars[0]).toMatchObject({ name: 'Hilux', distance: 50 });
  });

  it('rejects a malformed or future month', async () => {
    const { agent } = await agentWithLogin(app, 'admin');
    expect((await agent.get('/api/dashboard/admin?month=nope')).status).toBe(422);
    expect((await agent.get('/api/dashboard/admin?month=2099-01')).status).toBe(422);
  });
});
