import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { Car } from '../src/models/car.js';
import { agentWithLogin, setupTestDb } from './helpers.js';

setupTestDb();

describe('trip destination location', () => {
  let app: ReturnType<typeof createApp>;
  beforeEach(() => {
    app = createApp();
  });

  it('saves the destination point, and both the driver and the admin get it back', async () => {
    const { agent } = await agentWithLogin(app, 'driver');
    const car = await Car.create({ name: 'Hilux', plate: 'AAA1' });
    const res = await agent.post('/api/trips').send({ carId: String(car._id), destination: 'Eastgate', endMileage: 10, location: { lat: -17.83, lon: 31.05 } });
    expect(res.status).toBe(201);
    expect(res.body.location).toEqual({ lat: -17.83, lon: 31.05 });
    expect((await agent.get('/api/trips/mine')).body.items[0].location).toEqual({ lat: -17.83, lon: 31.05 });

    const { agent: admin } = await agentWithLogin(app, 'admin');
    expect((await admin.get('/api/trips')).body.items[0].location).toEqual({ lat: -17.83, lon: 31.05 });
  });

  it('still saves a trip with no location, and refuses an impossible one', async () => {
    const { agent } = await agentWithLogin(app, 'driver');
    const car = await Car.create({ name: 'Hilux', plate: 'AAA1' });
    const plain = await agent.post('/api/trips').send({ carId: String(car._id), destination: 'Somewhere', endMileage: 10 });
    expect(plain.status).toBe(201);
    expect(plain.body.location).toBeUndefined();
    const bad = await agent.post('/api/trips').send({ carId: String(car._id), destination: 'Nowhere', endMileage: 20, location: { lat: 123, lon: 31 } });
    expect(bad.status).toBe(422);
  });
});

describe('trip start point', () => {
  it('saves where the trip started and returns it with the trip and the car photo version', async () => {
    const app = createApp();
    const { agent } = await agentWithLogin(app, 'driver');
    const car = await Car.create({ name: 'Hilux', plate: 'AAA1', imageVersion: 3 });
    const res = await agent.post('/api/trips').send({
      carId: String(car._id), destination: 'Eastgate', endMileage: 10,
      location: { lat: -17.83, lon: 31.05 }, origin: { lat: -17.78, lon: 31.01 },
    });
    expect(res.status).toBe(201);
    const mine = (await agent.get('/api/trips/mine')).body.items[0];
    expect(mine.origin).toEqual({ lat: -17.78, lon: 31.01 });
    expect(mine.car).toMatchObject({ _id: String(car._id), imageVersion: 3 });
    const bad = await agent.post('/api/trips').send({ carId: String(car._id), destination: 'X', endMileage: 20, origin: { lat: 200, lon: 0 } });
    expect(bad.status).toBe(422);
  });
});

describe('car photos on trips', () => {
  it('returns the car photo list with each trip so the trip card can page through them', async () => {
    const app = createApp();
    const { agent } = await agentWithLogin(app, 'driver');
    const car = await Car.create({ name: 'Hilux', plate: 'AAA1', photos: [{ v: 1 }, { v: 2 }], imageVersion: 1 });
    await agent.post('/api/trips').send({ carId: String(car._id), destination: 'X', endMileage: 10 });
    const trip = (await agent.get('/api/trips/mine')).body.items[0];
    expect(trip.car.photos).toHaveLength(2);
    expect(trip.car.photos[0]._id).toBeTruthy();
  });
});
