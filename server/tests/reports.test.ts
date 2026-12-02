import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { Car } from '../src/models/car.js';
import { Trip } from '../src/models/trip.js';
import { agentWithLogin, makeUser, setupTestDb } from './helpers.js';

setupTestDb();

describe('mileage report', () => {
  let app: ReturnType<typeof createApp>;
  beforeEach(() => {
    app = createApp();
  });

  async function seed() {
    const active = await Car.create({ name: 'Active Car', plate: 'AAA1' });
    const gone = await Car.create({ name: 'Old Car', plate: 'OLD1', isActive: false });
    const { user: d1 } = await makeUser('driver', { name: 'Active Driver' });
    const { user: d2 } = await makeUser('driver', { name: 'Gone Driver', isActive: false });
    const t = (driverId: unknown, carId: unknown, date: string, start: number, end: number) =>
      ({ driverId, carId, destination: 'X', startMileage: start, endMileage: end, date: new Date(`${date}T00:00:00Z`) });
    await Trip.insertMany([
      t(d1._id, active._id, '2025-05-05', 0, 10),
      t(d1._id, gone._id, '2025-05-06', 10, 40),
      t(d2._id, gone._id, '2025-05-07', 40, 45),
      t(d2._id, active._id, '2024-01-01', 0, 999),
    ]);
    return { active, gone, d1, d2 };
  }

  it('groups by car and still includes deactivated cars, flagged inactive', async () => {
    await seed();
    const { agent } = await agentWithLogin(app, 'admin');
    const res = await agent.get('/api/reports/mileage?from=2025-05-01&to=2025-05-31&groupBy=car');
    expect(res.status).toBe(200);
    const byName = Object.fromEntries(res.body.map((r: { name: string }) => [r.name, r]));
    expect(byName['Active Car'].distance).toBe(10);
    expect(byName['Active Car'].isActive).toBe(true);
    expect(byName['Old Car'].distance).toBe(35);
    expect(byName['Old Car'].trips).toBe(2);
    expect(byName['Old Car'].isActive).toBe(false);
  });

  it('groups by driver and includes deactivated drivers', async () => {
    await seed();
    const { agent } = await agentWithLogin(app, 'admin');
    const res = await agent.get('/api/reports/mileage?from=2025-05-01&to=2025-05-31&groupBy=driver');
    const byName = Object.fromEntries(res.body.map((r: { name: string }) => [r.name, r]));
    expect(byName['Active Driver'].distance).toBe(40);
    expect(byName['Gone Driver'].distance).toBe(5);
    expect(byName['Gone Driver'].isActive).toBe(false);
  });

  it('the to date is inclusive of the whole day', async () => {
    await seed();
    const { agent } = await agentWithLogin(app, 'admin');
    const res = await agent.get('/api/reports/mileage?from=2025-05-07&to=2025-05-07&groupBy=driver');
    expect(res.body).toHaveLength(1);
    expect(res.body[0].name).toBe('Gone Driver');
  });

  it('rejects ranges over 366 days, inverted ranges, bad dates and bad groupBy with 422', async () => {
    const { agent } = await agentWithLogin(app, 'admin');
    const q = (s: string) => agent.get(`/api/reports/mileage?${s}`);
    expect((await q('from=2023-01-01&to=2025-01-01&groupBy=car')).status).toBe(422);
    expect((await q('from=2025-05-10&to=2025-05-01&groupBy=car')).status).toBe(422);
    expect((await q('from=nope&to=2025-05-01&groupBy=car')).status).toBe(422);
    expect((await q('from=2025-05-01&to=2025-05-02&groupBy=colour')).status).toBe(422);
    expect((await q('from=2025-05-01&to=2025-05-02')).status).toBe(422);
  });

  it('is admin only', async () => {
    const { agent } = await agentWithLogin(app, 'driver');
    expect((await agent.get('/api/reports/mileage?from=2025-05-01&to=2025-05-02&groupBy=car')).status).toBe(403);
  });
});
