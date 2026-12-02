import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { Car } from '../src/models/car.js';
import { Client } from '../src/models/client.js';
import { Trip } from '../src/models/trip.js';
import { clientKey } from '../src/services/clientKey.js';
import { agentWithLogin, setupTestDb } from './helpers.js';

setupTestDb();

const trip = (carId: unknown, extra: Record<string, unknown> = {}) => ({
  carId,
  destination: 'Econet Centers',
  startMileage: 1000,
  endMileage: 1022,
  date: '2025-09-12',
  legs: [{ start: '09:27', end: '11:24' }],
  ...extra,
});

describe('trips', () => {
  let app: ReturnType<typeof createApp>;
  beforeEach(() => {
    app = createApp();
  });

  it('records a trip on an active car and advances the car mileage', async () => {
    const car = await Car.create({ name: 'Toyota Fielder', plate: 'AGI2489', currentMileage: 1000 });
    const { agent, user } = await agentWithLogin(app, 'driver');
    const res = await agent.post('/api/trips').send(trip(car._id));
    expect(res.status).toBe(201);
    expect(String(res.body.driverId)).toBe(String(user._id));
    expect((await Car.findById(car._id))!.currentMileage).toBe(1022);
  });

  it('startMileage defaults to the car current mileage', async () => {
    const car = await Car.create({ name: 'A', plate: 'AAA1', currentMileage: 500 });
    const { agent } = await agentWithLogin(app, 'driver');
    const res = await agent.post('/api/trips').send({ carId: car._id, destination: 'X', endMileage: 530 });
    expect(res.status).toBe(201);
    expect(res.body.startMileage).toBe(500);
  });

  it('rejects a trip on an inactive car with 409 and does not change the car', async () => {
    const car = await Car.create({ name: 'A', plate: 'AAA1', currentMileage: 1000, isActive: false });
    const { agent } = await agentWithLogin(app, 'driver');
    const res = await agent.post('/api/trips').send(trip(car._id));
    expect(res.status).toBe(409);
    expect(await Trip.countDocuments({})).toBe(0);
    expect((await Car.findById(car._id))!.currentMileage).toBe(1000);
  });

  it('rejects end < start and start < car current mileage with 422', async () => {
    const car = await Car.create({ name: 'A', plate: 'AAA1', currentMileage: 1000 });
    const { agent } = await agentWithLogin(app, 'driver');
    expect((await agent.post('/api/trips').send(trip(car._id, { endMileage: 900 }))).status).toBe(422);
    expect((await agent.post('/api/trips').send(trip(car._id, { startMileage: 900, endMileage: 950 }))).status).toBe(422);
    expect(await Trip.countDocuments({})).toBe(0);
  });

  it('rejects implausible mileage: fractional, over 3000 km in one trip, or beyond the odometer cap', async () => {
    const car = await Car.create({ name: 'A', plate: 'AAA1', currentMileage: 1000 });
    const { agent } = await agentWithLogin(app, 'driver');
    expect((await agent.post('/api/trips').send(trip(car._id, { endMileage: 1000.5 }))).status).toBe(422);
    expect((await agent.post('/api/trips').send(trip(car._id, { endMileage: 4001 }))).status).toBe(422);
    expect((await agent.post('/api/trips').send(trip(car._id, { endMileage: 99999999 }))).status).toBe(422);
    expect((await agent.post('/api/trips').send(trip(car._id, { endMileage: 4000 }))).status).toBe(201);
    expect((await Car.findById(car._id))!.currentMileage).toBe(4000);
  });

  it('rejects malformed input: bad times, 3 legs, missing destination, unknown car', async () => {
    const car = await Car.create({ name: 'A', plate: 'AAA1', currentMileage: 1000 });
    const { agent } = await agentWithLogin(app, 'driver');
    expect((await agent.post('/api/trips').send(trip(car._id, { legs: [{ start: '25:99', end: '11:00' }] }))).status).toBe(422);
    const three = [1, 2, 3].map(() => ({ start: '09:00', end: '10:00' }));
    expect((await agent.post('/api/trips').send(trip(car._id, { legs: three }))).status).toBe(422);
    expect((await agent.post('/api/trips').send(trip(car._id, { destination: '' }))).status).toBe(422);
    expect((await agent.post('/api/trips').send(trip('64b000000000000000000000'))).status).toBe(404);
  });

  it('keeps showing trips for a car deactivated later, with its name, and totals mileage', async () => {
    const car = await Car.create({ name: 'Toyota Fielder', plate: 'AGI2489', currentMileage: 1000 });
    const { agent } = await agentWithLogin(app, 'driver');
    await agent.post('/api/trips').send(trip(car._id));
    await agent.post('/api/trips').send(trip(car._id, { startMileage: 1022, endMileage: 1030, date: '2025-09-13' }));
    await Car.updateOne({ _id: car._id }, { isActive: false });
    const res = await agent.get('/api/trips/mine');
    expect(res.status).toBe(200);
    expect(res.body.total).toBe(2);
    expect(res.body.totalMileage).toBe(30);
    expect(res.body.items[0].car.name).toBe('Toyota Fielder');
    expect(res.body.items[0].date >= res.body.items[1].date).toBe(true);
  });

  it('a driver only sees their own trips', async () => {
    const car = await Car.create({ name: 'A', plate: 'AAA1', currentMileage: 0 });
    const { agent: a } = await agentWithLogin(app, 'driver');
    const { agent: b } = await agentWithLogin(app, 'driver');
    await a.post('/api/trips').send(trip(car._id, { startMileage: 0, endMileage: 10 }));
    expect((await b.get('/api/trips/mine')).body.total).toBe(0);
  });

  it('trips pagination tolerates absurd paging params', async () => {
    const { agent } = await agentWithLogin(app, 'driver');
    const res = await agent.get('/api/trips/mine').query({ page: '-1', pageSize: '999999' });
    expect(res.status).toBe(200);
    expect(res.body.pageSize).toBe(100);
  });
});

describe('clients', () => {
  let app: ReturnType<typeof createApp>;
  beforeEach(() => {
    app = createApp();
  });

  it('clientKey merges spacing and case variants', () => {
    expect(clientKey('PIZZA INN 2')).toBe(clientKey('Pizza  Inn2'));
    expect(clientKey(' NBS ')).toBe(clientKey('nbs'));
    expect(clientKey('Nestle')).not.toBe(clientKey('NBS'));
  });

  it('lists with search; admin can add; duplicates by key are 409', async () => {
    await Client.create([
      { name: 'Econet Wireless', key: clientKey('Econet Wireless') },
      { name: 'Zuva', key: clientKey('Zuva') },
    ]);
    const { agent: driver } = await agentWithLogin(app, 'driver');
    const found = await driver.get('/api/clients').query({ q: 'econ' });
    expect(found.body.items.map((c: { name: string }) => c.name)).toEqual(['Econet Wireless']);
    expect((await driver.post('/api/clients').send({ name: 'New Co' })).status).toBe(403);
    const { agent: admin } = await agentWithLogin(app, 'admin');
    expect((await admin.post('/api/clients').send({ name: 'New Co' })).status).toBe(201);
    expect((await admin.post('/api/clients').send({ name: 'new  co' })).status).toBe(409);
  });
});
