import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';

describe('security headers', () => {
  it('sends the origin as the referrer and allows both map tile hosts, because OpenStreetMap blocks tile requests without a Referer', async () => {
    const res = await request(createApp()).get('/api/health');
    expect(res.headers['referrer-policy']).toBe('strict-origin-when-cross-origin');
    const csp = res.headers['content-security-policy'];
    expect(csp).toContain('https://tile.openstreetmap.org');
    expect(csp).toContain('https://*.basemaps.cartocdn.com');
  });
});
