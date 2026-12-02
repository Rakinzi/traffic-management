import { mkdtemp, readdir, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import request from 'supertest';
import sharp from 'sharp';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { Car } from '../src/models/car.js';
import { diskImageStore } from '../src/services/imageStore.js';
import { agentWithLogin, setupTestDb } from './helpers.js';

setupTestDb();

const photo = (width = 2400, height = 1600) =>
  sharp({ create: { width, height, channels: 3, background: '#e82828' } })
    .jpeg()
    .toBuffer();

describe('car images', () => {
  let dir: string;
  let app: ReturnType<typeof createApp>;
  beforeEach(async () => {
    dir = await mkdtemp(path.join(os.tmpdir(), 'fleet-img-'));
    app = createApp({ imageStore: diskImageStore(dir) });
  });
  afterEach(() => rm(dir, { recursive: true, force: true }));

  it('only admins can upload; signed-out users cannot view', async () => {
    const car = await Car.create({ name: 'A', plate: 'AAA1' });
    const { agent: driver } = await agentWithLogin(app, 'driver');
    const put = await driver.put(`/api/cars/${car.id}/image`).set('Content-Type', 'image/jpeg').send(await photo());
    expect(put.status).toBe(403);
    expect((await request(app).get(`/api/cars/${car.id}/image`)).status).toBe(401);
  });

  it('stores a resized webp as a file, not in the database', async () => {
    const car = await Car.create({ name: 'A', plate: 'AAA1' });
    const { agent: admin } = await agentWithLogin(app, 'admin');
    const put = await admin.put(`/api/cars/${car.id}/image`).set('Content-Type', 'image/jpeg').send(await photo());
    expect(put.status).toBe(200);
    expect(put.body.imageVersion).toEqual(expect.any(Number));

    expect(await readdir(path.join(dir, 'cars'))).toHaveLength(1);
    const raw = await Car.findById(car.id).lean();
    expect(JSON.stringify(raw)).not.toMatch(/Buffer|\"data\"/);

    const { agent: driver } = await agentWithLogin(app, 'driver');
    const get = await driver.get(`/api/cars/${car.id}/image`).buffer(true).parse((res, cb) => {
      const chunks: Buffer[] = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => cb(null, Buffer.concat(chunks)));
    });
    expect(get.status).toBe(200);
    expect(get.headers['content-type']).toBe('image/webp');
    const meta = await sharp(get.body as Buffer).metadata();
    expect(meta.format).toBe('webp');
    expect(meta.width).toBeLessThanOrEqual(960);
  });

  it('rejects bytes that are not an image, and a missing body', async () => {
    const car = await Car.create({ name: 'A', plate: 'AAA1' });
    const { agent: admin } = await agentWithLogin(app, 'admin');
    const fake = await admin.put(`/api/cars/${car.id}/image`).set('Content-Type', 'image/jpeg').send(Buffer.from('not an image'));
    expect(fake.status).toBe(422);
    const none = await admin.put(`/api/cars/${car.id}/image`);
    expect(none.status).toBe(422);
    expect((await Car.findById(car.id))!.get('imageVersion')).toBeUndefined();
  });

  it('404 when the car has no image or does not exist', async () => {
    const car = await Car.create({ name: 'A', plate: 'AAA1' });
    const { agent: admin } = await agentWithLogin(app, 'admin');
    expect((await admin.get(`/api/cars/${car.id}/image`)).status).toBe(404);
    expect((await admin.put('/api/cars/64b000000000000000000000/image').set('Content-Type', 'image/png').send(await photo())).status).toBe(404);
  });

  it('delete removes the file and clears the version; car lists expose imageVersion', async () => {
    const car = await Car.create({ name: 'A', plate: 'AAA1' });
    const { agent: admin } = await agentWithLogin(app, 'admin');
    await admin.put(`/api/cars/${car.id}/image`).set('Content-Type', 'image/jpeg').send(await photo());
    const list = await admin.get('/api/cars');
    expect(list.body.items[0].imageVersion).toEqual(expect.any(Number));

    expect((await admin.delete(`/api/cars/${car.id}/image`)).status).toBe(204);
    expect(await readdir(path.join(dir, 'cars'))).toHaveLength(0);
    expect((await admin.get(`/api/cars/${car.id}/image`)).status).toBe(404);
    expect((await admin.get('/api/cars')).body.items[0].imageVersion).toBeUndefined();
  });
});
