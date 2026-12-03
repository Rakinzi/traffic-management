import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { Car } from '../src/models/car.js';
import { Trip } from '../src/models/trip.js';
import { agentWithLogin, makeUser, setupTestDb } from './helpers.js';

setupTestDb();
const app = createApp();

const trip = (driverId: any, carId: any, day: string, km: number, start = 100) =>
  Trip.create({ driverId, carId, destination: `Dest ${day}`, startMileage: start, endMileage: start + km, date: new Date(`${day}T08:00:00Z`) });

describe('car usage in lists', () => {
  it('adds trip count and last trip date to each car, and zero for an unused one', async () => {
    const { agent, user } = await agentWithLogin(app, 'driver');
    const used = await Car.create({ name: 'Used', plate: 'U1', currentMileage: 500 });
    await Car.create({ name: 'Unused', plate: 'N1' });
    await trip(user._id, used._id, '2026-11-01', 10);
    await trip(user._id, used._id, '2026-11-20', 30);
    const res = await agent.get('/api/cars/available');
    const byName = Object.fromEntries(res.body.items.map((c: any) => [c.name, c]));
    expect(byName.Used.tripCount).toBe(2);
    expect(byName.Used.lastTripAt).toBe('2026-11-20T08:00:00.000Z');
    expect(byName.Unused.tripCount).toBe(0);
    expect(byName.Unused.lastTripAt).toBeNull();
  });
});

describe('GET /api/cars/:id/summary', () => {
  it('gives a driver car-wide totals but only their own recent trips', async () => {
    const { agent, user } = await agentWithLogin(app, 'driver');
    const { user: other } = await makeUser('driver');
    const car = await Car.create({ name: 'Hilux', plate: 'H1', currentMileage: 900 });
    await trip(user._id, car._id, '2026-11-01', 10);
    await trip(other._id, car._id, '2026-11-02', 40);
    const res = await agent.get(`/api/cars/${car._id}/summary`);
    expect(res.status).toBe(200);
    expect(res.body.car).toMatchObject({ name: 'Hilux', plate: 'H1', currentMileage: 900 });
    expect(res.body.stats).toMatchObject({ trips: 2, totalKm: 50, lastTripAt: '2026-11-02T08:00:00.000Z' });
    expect(res.body.recentTrips).toHaveLength(1);
    expect(res.body.recentTrips[0]).toMatchObject({ destination: 'Dest 2026-11-01' });
  });

  it('gives an admin every recent trip, newest first and capped at 5, with driver names', async () => {
    const { agent } = await agentWithLogin(app, 'admin');
    const { user: d } = await makeUser('driver', { name: 'Tendai' });
    const car = await Car.create({ name: 'Hilux', plate: 'H2' });
    for (let day = 10; day <= 17; day++) await trip(d._id, car._id, `2026-11-${day}`, 5);
    const res = await agent.get(`/api/cars/${car._id}/summary`);
    expect(res.body.stats.trips).toBe(8);
    expect(res.body.recentTrips).toHaveLength(5);
    expect(res.body.recentTrips[0].destination).toBe('Dest 2026-11-17');
    expect(res.body.recentTrips[0].driver.name).toBe('Tendai');
  });

  it('hides inactive cars from drivers but not from admins', async () => {
    const car = await Car.create({ name: 'Old', plate: 'O1', isActive: false });
    const { agent: driver } = await agentWithLogin(app, 'driver');
    expect((await driver.get(`/api/cars/${car._id}/summary`)).status).toBe(404);
    const { agent: admin } = await agentWithLogin(app, 'admin');
    expect((await admin.get(`/api/cars/${car._id}/summary`)).status).toBe(200);
  });

  it('404s for unknown or malformed ids and needs sign-in', async () => {
    const { agent } = await agentWithLogin(app, 'admin');
    expect((await agent.get('/api/cars/6b0fc69358d8bbecad219699/summary')).status).toBe(404);
    expect((await agent.get('/api/cars/nope/summary')).status).toBe(404);
    const request = (await import('supertest')).default;
    expect((await request(app).get('/api/cars/6b0fc69358d8bbecad219699/summary')).status).toBe(401);
  });
});
