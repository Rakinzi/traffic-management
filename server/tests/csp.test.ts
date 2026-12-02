import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';

describe('content security policy', () => {
  it('lets the trip form map load OpenStreetMap tiles and nothing else third-party', async () => {
    const csp = (await request(createApp()).get('/api/health')).headers['content-security-policy'];
    expect(csp).toContain("img-src 'self' data: blob: https://tile.openstreetmap.org");
    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("script-src 'self'");
  });
});
