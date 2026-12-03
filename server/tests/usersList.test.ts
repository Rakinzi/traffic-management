import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { Car } from '../src/models/car.js';
import { Trip } from '../src/models/trip.js';
import { agentWithLogin, makeUser, setupTestDb } from './helpers.js';

setupTestDb();

describe('users list', () => {
  let app: ReturnType<typeof createApp>;
  beforeEach(() => {
    app = createApp();
  });

  it('reports each person\'s trips and distance, and tab counts that follow the search but not the status tab', async () => {
    const { agent } = await agentWithLogin(app, 'admin');
    const { user: busy } = await makeUser('driver', { name: 'Busy Driver', username: 'busy' });
    await makeUser('driver', { name: 'Idle Driver', username: 'idle', isActive: false });
    const car = await Car.create({ name: 'Toyota Allex', plate: 'AAA1' });
    await Trip.create([
      { driverId: busy._id, carId: car._id, destination: 'A', startMileage: 100, endMileage: 110, date: new Date() },
      { driverId: busy._id, carId: car._id, destination: 'B', startMileage: 110, endMileage: 125, date: new Date() },
    ]);

    const res = await agent.get('/api/users?status=inactive&role=driver');
    expect(res.body.counts).toEqual({ all: 2, active: 1, inactive: 1 });
    expect(res.body.items).toHaveLength(1);
    expect(res.body.items[0]).toMatchObject({ username: 'idle', tripCount: 0, totalKm: 0 });

    const all = await agent.get('/api/users?role=driver&q=busy');
    expect(all.body.items[0]).toMatchObject({ username: 'busy', tripCount: 2, totalKm: 25 });
    expect(all.body.counts).toEqual({ all: 1, active: 1, inactive: 0 });
  });
});
