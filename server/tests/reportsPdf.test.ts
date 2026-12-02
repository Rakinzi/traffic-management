import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { Car } from '../src/models/car.js';
import { Trip } from '../src/models/trip.js';
import { renderMileagePdf } from '../src/services/mileagePdf.js';
import { agentWithLogin, makeUser, setupTestDb } from './helpers.js';

setupTestDb();

const pages = (pdf: Buffer) => (pdf.toString('latin1').match(/\/Type \/Page\b/g) ?? []).length;
const parse = (res: request.Response, cb: (err: Error | null, body: Buffer) => void) => {
  const chunks: Buffer[] = [];
  res.on('data', (c: Buffer) => chunks.push(c));
  res.on('end', () => cb(null, Buffer.concat(chunks)));
};
const rows = (n: number) =>
  Array.from({ length: n }, (_, i) => ({ id: String(i), name: `Driver ${i} with a rather long full name`, username: `user${i}`, isActive: i % 7 !== 0, trips: i + 1, distance: (n - i) * 13 }));
const input = (n: number) => ({
  rows: rows(n),
  from: '2026-12-01',
  to: '2026-12-31',
  groupBy: 'driver' as const,
  generatedBy: 'Dev Admin',
  generatedAt: new Date('2026-12-02T10:05:00Z'),
});

describe('renderMileagePdf', () => {
  it('makes a one-page PDF for a short report', async () => {
    const pdf = await renderMileagePdf(input(3));
    expect(pdf.subarray(0, 5).toString()).toBe('%PDF-');
    expect(pdf.toString('latin1')).toContain('%%EOF');
    expect(pages(pdf)).toBe(1);
  });

  it('paginates a long report instead of cutting rows off', async () => {
    expect(pages(await renderMileagePdf(input(150)))).toBeGreaterThan(2);
  });

  it('still produces a valid PDF when there are no trips', async () => {
    const pdf = await renderMileagePdf(input(0));
    expect(pdf.subarray(0, 5).toString()).toBe('%PDF-');
    expect(pages(pdf)).toBe(1);
  });
});

describe('GET /api/reports/mileage.pdf', () => {
  let app: ReturnType<typeof createApp>;
  beforeEach(() => {
    app = createApp();
  });
  const url = '/api/reports/mileage.pdf?from=2026-12-01&to=2026-12-31&groupBy=car';

  it('is admin only', async () => {
    const { agent } = await agentWithLogin(app, 'driver');
    expect((await agent.get(url)).status).toBe(403);
    expect((await request(app).get(url)).status).toBe(401);
  });

  it('returns a downloadable PDF named for the range and grouping', async () => {
    const car = await Car.create({ name: 'A', plate: 'AAA1' });
    const { user } = await makeUser('driver');
    await Trip.create({ driverId: user._id, carId: car._id, destination: 'X', startMileage: 0, endMileage: 40, date: new Date('2026-12-02T09:00:00Z') });
    const { agent } = await agentWithLogin(app, 'admin');
    const res = await agent.get(url).buffer(true).parse(parse);
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toBe('application/pdf');
    expect(res.headers['content-disposition']).toBe('attachment; filename="mileage-by-car-2026-12-01-to-2026-12-31.pdf"');
    expect((res.body as Buffer).subarray(0, 5).toString()).toBe('%PDF-');
  });

  it('validates the query like the JSON report does', async () => {
    const { agent } = await agentWithLogin(app, 'admin');
    expect((await agent.get('/api/reports/mileage.pdf?from=bad&to=2026-12-31&groupBy=car')).status).toBe(422);
    expect((await agent.get('/api/reports/mileage.pdf?from=2026-12-31&to=2026-12-01&groupBy=car')).status).toBe(422);
  });
});
