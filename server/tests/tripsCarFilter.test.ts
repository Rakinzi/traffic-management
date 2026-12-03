import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { Car } from '../src/models/car.js';
import { Trip } from '../src/models/trip.js';
import { agentWithLogin, makeUser, setupTestDb } from './helpers.js';

setupTestDb();

describe('filtering trips by car', () => {
  let app: ReturnType<typeof createApp>;
  beforeEach(() => {
    app = createApp();
  });

  async function seed(driverId: unknown) {
    const a = await Car.create({ name: 'Allex', plate: 'AAA1' });
    const b = await Car.create({ name: 'Hilux', plate: 'BBB2', isActive: false });
    const unused = await Car.create({ name: 'Unused', plate: 'CCC3' });
    const { user: other } = await makeUser('driver');
    const trip = (d: unknown, carId: unknown, km: number) => ({ driverId: d, carId, destination: 'X', startMileage: 0, endMileage: km, date: new Date('2026-12-02T00:00:00Z') });
    await Trip.insertMany([trip(driverId, a._id, 10), trip(driverId, a._id, 20), trip(driverId, b._id, 5), trip(other._id, b._id, 100)]);
    return { a, b, unused };
  }

  it('narrows a driver to one of their own cars, with the matching total', async () => {
    const { agent, user } = await agentWithLogin(app, 'driver');
    const { a, b } = await seed(user._id);
    const all = await agent.get('/api/trips/mine');
    expect(all.body.total).toBe(3);
    const one = await agent.get(`/api/trips/mine?carId=${a._id}`);
    expect(one.body.total).toBe(2);
    expect(one.body.totalMileage).toBe(30);
    // The other driver's 100 km in the Hilux never leaks in.
    expect((await agent.get(`/api/trips/mine?carId=${b._id}`)).body.totalMileage).toBe(5);
  });

  it('lists only the cars the driver has used, inactive ones included', async () => {
    const { agent, user } = await agentWithLogin(app, 'driver');
    await seed(user._id);
    const res = await agent.get('/api/trips/mine/cars');
    expect(res.body.map((c: { name: string }) => c.name)).toEqual(['Allex', 'Hilux']);
  });

  it('lets an admin filter all trips by car and lists every car with trips', async () => {
    const { user: driver } = await makeUser('driver');
    const { a, b } = await seed(driver._id);
    const { agent } = await agentWithLogin(app, 'admin');
    expect((await agent.get(`/api/trips?carId=${b._id}`)).body.totalMileage).toBe(105);
    expect((await agent.get(`/api/trips?carId=${a._id}`)).body.total).toBe(2);
    expect((await agent.get('/api/trips/cars')).body).toHaveLength(2);
  });

  it('rejects a malformed car id, and keeps admin-only lists away from drivers', async () => {
    const { agent } = await agentWithLogin(app, 'driver');
    expect((await agent.get('/api/trips/mine?carId=nope')).status).toBe(422);
    expect((await agent.get('/api/trips/cars')).status).toBe(403);
    expect((await agent.get('/api/trips/mine.pdf?from=2026-12-01&to=2026-12-31&carId=nope')).status).toBe(422);
    expect((await request(app).get('/api/trips/mine/cars')).status).toBe(401);
  });
});
