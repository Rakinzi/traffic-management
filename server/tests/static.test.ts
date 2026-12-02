import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';

let dir: string;
beforeAll(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fleet-static-'));
  fs.writeFileSync(path.join(dir, 'index.html'), '<!doctype html><title>SPA</title>');
  fs.mkdirSync(path.join(dir, 'assets'));
  fs.writeFileSync(path.join(dir, 'assets', 'app.js'), 'console.log(1)');
});
afterAll(() => fs.rmSync(dir, { recursive: true, force: true }));

describe('static client serving', () => {
  it('serves index.html for client-side routes', async () => {
    const res = await request(createApp({ staticDir: dir })).get('/admin/cars');
    expect(res.status).toBe(200);
    expect(res.text).toContain('<title>SPA</title>');
  });

  it('serves real assets as themselves', async () => {
    const res = await request(createApp({ staticDir: dir })).get('/assets/app.js');
    expect(res.status).toBe(200);
    expect(res.text).toBe('console.log(1)');
  });

  it('unknown /api paths still return JSON 404, not the SPA', async () => {
    const res = await request(createApp({ staticDir: dir })).get('/api/unknown');
    expect(res.status).toBe(404);
    expect(res.body.error).toBeTruthy();
  });

  it('without a staticDir, non-api paths are not handled', async () => {
    expect((await request(createApp()).get('/admin/cars')).status).toBe(404);
  });
});
