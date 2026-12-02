import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { Car } from '../src/models/car.js';
import { Trip } from '../src/models/trip.js';
import { agentWithLogin, setupTestDb } from './helpers.js';

setupTestDb();
const app = createApp();

async function seed(driverId: unknown, n: number) {
  const car = await Car.create({ name: 'Toyota Allex', plate: 'AAA1' });
  await Trip.insertMany(
    Array.from({ length: n }, (_, i) => ({
      driverId,
      carId: car._id,
      destination: i === 0 ? 'Bulawayo' : `Harare ${i}`,
      startMileage: i * 10,
      endMileage: i * 10 + 5,
      date: new Date(Date.UTC(2026, 0, i + 1)),
    })),
  );
}

describe('GET /api/trips (admin)', () => {
  it('is admin only', async () => {
    expect((await request(app).get('/api/trips')).status).toBe(401);
    const { agent } = await agentWithLogin(app, 'driver');
    expect((await agent.get('/api/trips')).status).toBe(403);
  });

  it('pages every driver\'s trips, newest first, with driver and car, and total distance', async () => {
    const { agent, user } = await agentWithLogin(app, 'admin');
    await seed(user._id, 5);
    const res = await agent.get('/api/trips?page=2&pageSize=2');
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ total: 5, page: 2, pageSize: 2, totalMileage: 25 });
    expect(res.body.items).toHaveLength(2);
    expect(res.body.items[0]).toMatchObject({ destination: 'Harare 2', car: { plate: 'AAA1' }, driver: { name: user.name } });
  });

  it('filters by destination text', async () => {
    const { agent, user } = await agentWithLogin(app, 'admin');
    await seed(user._id, 4);
    const res = await agent.get('/api/trips?q=bulawayo');
    expect(res.body.total).toBe(1);
    expect(res.body.items[0].destination).toBe('Bulawayo');
  });

  it('answers an out-of-range page with an empty list, not an error', async () => {
    const { agent, user } = await agentWithLogin(app, 'admin');
    await seed(user._id, 2);
    const res = await agent.get('/api/trips?page=99999999999999999999');
    expect(res.status).toBe(200);
    expect(res.body.items).toEqual([]);
  });
});
