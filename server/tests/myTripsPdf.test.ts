import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { Car } from '../src/models/car.js';
import { Trip } from '../src/models/trip.js';
import { agentWithLogin, makeUser, setupTestDb } from './helpers.js';

setupTestDb();

const binary = (res: request.Response, cb: (err: Error | null, body: Buffer) => void) => {
  const chunks: Buffer[] = [];
  res.on('data', (c: Buffer) => chunks.push(c));
  res.on('end', () => cb(null, Buffer.concat(chunks)));
};

describe('GET /api/trips/mine.pdf', () => {
  let app: ReturnType<typeof createApp>;
  beforeEach(() => {
    app = createApp();
  });

  it('gives a driver a PDF of their own trips in the range', async () => {
    const { agent, user } = await agentWithLogin(app, 'driver');
    const { user: other } = await makeUser('driver');
    const car = await Car.create({ name: 'Hilux', plate: 'AAA1' });
    const trip = (driverId: unknown, date: string) => ({ driverId, carId: car._id, destination: 'Eastgate', startMileage: 0, endMileage: 10, date: new Date(`${date}T00:00:00Z`) });
    await Trip.insertMany([trip(user._id, '2026-12-02'), trip(other._id, '2026-12-02'), trip(user._id, '2025-01-01')]);
    const res = await agent.get('/api/trips/mine.pdf?from=2026-12-01&to=2026-12-31').buffer(true).parse(binary);
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toBe('application/pdf');
    expect(res.headers['content-disposition']).toContain('my-trips-2026-12-01-to-2026-12-31.pdf');
    expect((res.body as Buffer).subarray(0, 5).toString()).toBe('%PDF-');
  });

  it('makes a PDF even when there are no trips', async () => {
    const { agent } = await agentWithLogin(app, 'driver');
    const res = await agent.get('/api/trips/mine.pdf?from=2026-12-01&to=2026-12-31').buffer(true).parse(binary);
    expect(res.status).toBe(200);
  });

  it('rejects a bad range, and signed-out callers', async () => {
    const { agent } = await agentWithLogin(app, 'driver');
    expect((await agent.get('/api/trips/mine.pdf?from=2026-12-31&to=2026-12-01')).status).toBe(422);
    expect((await agent.get('/api/trips/mine.pdf?from=2024-01-01&to=2026-12-31')).status).toBe(422);
    expect((await agent.get('/api/trips/mine.pdf')).status).toBe(422);
    expect((await request(app).get('/api/trips/mine.pdf?from=2026-12-01&to=2026-12-31')).status).toBe(401);
  });
});
