import { mkdtemp, readdir, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import request from 'supertest';
import sharp from 'sharp';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { Car } from '../src/models/car.js';
import { diskImageStore } from '../src/services/imageStore.js';
import { migrateLegacyPhotos } from '../src/services/carPhotos.js';
import { agentWithLogin, setupTestDb } from './helpers.js';

setupTestDb();

const photo = (color = '#e82828', width = 2400, height = 1600) =>
  sharp({ create: { width, height, channels: 3, background: color } }).jpeg().toBuffer();

const bytes = (res: request.Response) => res.body as Buffer;
const binary = (r: request.Test) =>
  r.buffer(true).parse((res, cb) => {
    const chunks: Buffer[] = [];
    res.on('data', (c) => chunks.push(c));
    res.on('end', () => cb(null, Buffer.concat(chunks)));
  });

describe('car photos', () => {
  let dir: string;
  let store: ReturnType<typeof diskImageStore>;
  let app: ReturnType<typeof createApp>;
  beforeEach(async () => {
    dir = await mkdtemp(path.join(os.tmpdir(), 'fleet-img-'));
    store = diskImageStore(dir);
    app = createApp({ imageStore: store });
  });
  afterEach(() => rm(dir, { recursive: true, force: true }));

  const upload = async (agent: request.Agent, id: string, color?: string) =>
    agent.post(`/api/cars/${id}/photos`).set('Content-Type', 'image/jpeg').send(await photo(color));

  it('only admins can add, signed-out users cannot view', async () => {
    const car = await Car.create({ name: 'A', plate: 'AAA1' });
    const { agent: driver } = await agentWithLogin(app, 'driver');
    expect((await upload(driver, car.id)).status).toBe(403);
    expect((await request(app).get(`/api/cars/${car.id}/image`)).status).toBe(401);
  });

  it('stores each photo as a resized webp file and lists it on the car, first photo is the cover', async () => {
    const car = await Car.create({ name: 'A', plate: 'AAA1' });
    const { agent: admin } = await agentWithLogin(app, 'admin');
    const res = await upload(admin, car.id);
    expect(res.status).toBe(201);
    expect(res.body.photos).toHaveLength(1);
    expect(res.body.imageVersion).toEqual(expect.any(Number));
    const photoId = res.body.photos[0]._id;

    expect(await readdir(path.join(dir, 'cars', car.id))).toEqual([`${photoId}.webp`]);
    expect(JSON.stringify(await Car.findById(car.id).lean())).not.toMatch(/Buffer|"data"/);

    const { agent: driver } = await agentWithLogin(app, 'driver');
    const get = await binary(driver.get(`/api/cars/${car.id}/photos/${photoId}`));
    expect(get.headers['content-type']).toBe('image/webp');
    const meta = await sharp(bytes(get)).metadata();
    expect(meta.format).toBe('webp');
    expect(meta.width).toBeLessThanOrEqual(1600);
    expect(bytes(await binary(driver.get(`/api/cars/${car.id}/image`)))).toEqual(bytes(get));
  });

  it('rejects bytes that are not an image and an empty body', async () => {
    const car = await Car.create({ name: 'A', plate: 'AAA1' });
    const { agent: admin } = await agentWithLogin(app, 'admin');
    const fake = await admin.post(`/api/cars/${car.id}/photos`).set('Content-Type', 'image/jpeg').send(Buffer.from('not an image'));
    expect(fake.status).toBe(422);
    expect((await admin.post(`/api/cars/${car.id}/photos`)).status).toBe(422);
    expect((await Car.findById(car.id))!.photos).toHaveLength(0);
  });

  it('allows at most 8 photos per car', async () => {
    const car = await Car.create({ name: 'A', plate: 'AAA1' });
    const { agent: admin } = await agentWithLogin(app, 'admin');
    for (let i = 0; i < 8; i++) expect((await upload(admin, car.id)).status).toBe(201);
    const ninth = await upload(admin, car.id);
    expect(ninth.status).toBe(409);
    expect(ninth.body.error).toMatch(/up to 8/i);
  });

  it('make cover moves a photo first and changes what /image serves', async () => {
    const car = await Car.create({ name: 'A', plate: 'AAA1' });
    const { agent: admin } = await agentWithLogin(app, 'admin');
    await upload(admin, car.id, '#e82828');
    const second = (await upload(admin, car.id, '#0000ff')).body;
    const secondId = second.photos[1]._id;
    const before = bytes(await binary(admin.get(`/api/cars/${car.id}/image`)));

    const res = await admin.patch(`/api/cars/${car.id}/photos/${secondId}/cover`);
    expect(res.status).toBe(200);
    expect(res.body.photos[0]._id).toBe(secondId);
    expect(res.body.imageVersion).toBeGreaterThanOrEqual(second.imageVersion);
    const after = bytes(await binary(admin.get(`/api/cars/${car.id}/image`)));
    expect(after).not.toEqual(before);
  });

  it('delete removes the file; deleting the cover promotes the next; deleting the last clears the cover', async () => {
    const car = await Car.create({ name: 'A', plate: 'AAA1' });
    const { agent: admin } = await agentWithLogin(app, 'admin');
    await upload(admin, car.id);
    const two = (await upload(admin, car.id, '#0000ff')).body;
    const [firstId, secondId] = two.photos.map((p: { _id: string }) => p._id);

    const del1 = await admin.delete(`/api/cars/${car.id}/photos/${firstId}`);
    expect(del1.status).toBe(200);
    expect(del1.body.photos.map((p: { _id: string }) => p._id)).toEqual([secondId]);
    expect(await readdir(path.join(dir, 'cars', car.id))).toEqual([`${secondId}.webp`]);
    expect((await admin.get(`/api/cars/${car.id}/image`)).status).toBe(200);

    const del2 = await admin.delete(`/api/cars/${car.id}/photos/${secondId}`);
    expect(del2.body.photos).toEqual([]);
    expect(del2.body.imageVersion).toBeUndefined();
    expect((await admin.get(`/api/cars/${car.id}/image`)).status).toBe(404);
  });

  it('404s for unknown cars and photos', async () => {
    const car = await Car.create({ name: 'A', plate: 'AAA1' });
    const { agent: admin } = await agentWithLogin(app, 'admin');
    expect((await upload(admin, '64b000000000000000000000')).status).toBe(404);
    expect((await admin.get(`/api/cars/${car.id}/photos/64b000000000000000000001`)).status).toBe(404);
    expect((await admin.delete(`/api/cars/${car.id}/photos/64b000000000000000000001`)).status).toBe(404);
    expect((await admin.patch(`/api/cars/${car.id}/photos/nope/cover`)).status).toBe(404);
  });

  it('migrates a legacy single photo into the new layout, once', async () => {
    const car = await Car.create({ name: 'A', plate: 'AAA1', imageVersion: 1234 });
    await store.put(`cars/${car.id}.webp`, await sharp(await photo()).webp().toBuffer());
    expect(await migrateLegacyPhotos(store)).toBe(1);
    const migrated = (await Car.findById(car.id))!;
    expect(migrated.photos).toHaveLength(1);
    expect(migrated.imageVersion).toBe(1234);
    expect(await store.get(`cars/${car.id}.webp`)).toBeNull();
    expect(await store.get(`cars/${car.id}/${migrated.photos[0]._id}.webp`)).not.toBeNull();
    expect(await migrateLegacyPhotos(store)).toBe(0);
    const { agent } = await agentWithLogin(app, 'driver');
    expect((await agent.get(`/api/cars/${car.id}/image`)).status).toBe(200);
  });
});
