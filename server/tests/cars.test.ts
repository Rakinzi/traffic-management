import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { Car } from '../src/models/car.js';
import { agentWithLogin, setupTestDb } from './helpers.js';

setupTestDb();

describe('cars API', () => {
  let app: ReturnType<typeof createApp>;
  beforeEach(() => {
    app = createApp();
  });

  it('non-admin POST /api/cars is 403, signed-out is 401', async () => {
    const { agent } = await agentWithLogin(app, 'driver');
    expect((await agent.post('/api/cars').send({ name: 'Toyota Allex', plate: 'AEQ9639' })).status).toBe(403);
    const { default: request } = await import('supertest');
    expect((await request(app).post('/api/cars').send({})).status).toBe(401);
  });

  it('admin creates a car; plate is uppercased; duplicate plate is 409', async () => {
    const { agent } = await agentWithLogin(app, 'admin');
    const ok = await agent.post('/api/cars').send({ name: 'Toyota Allex', plate: 'aeq9639', currentMileage: 1000 });
    expect(ok.status).toBe(201);
    expect(ok.body.plate).toBe('AEQ9639');
    expect(ok.body.isActive).toBe(true);
    const dup = await agent.post('/api/cars').send({ name: 'Other', plate: 'AEQ9639' });
    expect(dup.status).toBe(409);
  });

  it('/available excludes inactive cars; admin list filters by status', async () => {
    await Car.create([
      { name: 'A', plate: 'AAA1' },
      { name: 'B', plate: 'BBB2', isActive: false },
    ]);
    const { agent: driver } = await agentWithLogin(app, 'driver');
    const avail = await driver.get('/api/cars/available');
    expect(avail.status).toBe(200);
    expect(avail.body.items.map((c: { plate: string }) => c.plate)).toEqual(['AAA1']);

    const { agent: admin } = await agentWithLogin(app, 'admin');
    expect((await admin.get('/api/cars?status=inactive')).body.items).toHaveLength(1);
    expect((await admin.get('/api/cars?status=all')).body.total).toBe(2);
    expect((await driver.get('/api/cars')).status).toBe(403);
  });

  it('reports All / Active / Inactive counts that follow the search but not the status filter', async () => {
    await Car.create([
      { name: 'Toyota Allex', plate: 'AAA1' },
      { name: 'Toyota Fielder', plate: 'BBB2', isActive: false },
      { name: 'Mercedes Benz', plate: 'CCC3' },
    ]);
    const { agent } = await agentWithLogin(app, 'admin');
    expect((await agent.get('/api/cars?status=inactive')).body.counts).toEqual({ all: 3, active: 2, inactive: 1 });
    expect((await agent.get('/api/cars?q=toyota')).body.counts).toEqual({ all: 2, active: 1, inactive: 1 });
    const { agent: driver } = await agentWithLogin(app, 'driver');
    expect((await driver.get('/api/cars/available')).body).not.toHaveProperty('counts');
  });

  it('search escapes regex characters and tolerates a huge pageSize', async () => {
    await Car.create({ name: 'Toyota Fielder', plate: 'AGI2489' });
    const { agent } = await agentWithLogin(app, 'admin');
    const wild = await agent.get('/api/cars').query({ q: '.*', pageSize: 100000 });
    expect(wild.status).toBe(200);
    expect(wild.body.items).toHaveLength(0);
    expect(wild.body.pageSize).toBe(100);
    const hit = await agent.get('/api/cars').query({ q: 'agi24' });
    expect(hit.body.items).toHaveLength(1);
  });

  it('PATCH updates name and mileage but cannot change isActive', async () => {
    const car = await Car.create({ name: 'A', plate: 'AAA1' });
    const { agent } = await agentWithLogin(app, 'admin');
    const res = await agent.patch(`/api/cars/${car._id}`).send({ name: 'A2', currentMileage: 55, isActive: false });
    expect(res.status).toBe(200);
    expect(res.body.name).toBe('A2');
    expect(res.body.currentMileage).toBe(55);
    expect(res.body.isActive).toBe(true);
    expect((await agent.patch('/api/cars/not-an-id').send({ name: 'x' })).status).toBe(404);
  });
});
