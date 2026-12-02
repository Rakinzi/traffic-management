import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { agentWithLogin, setupTestDb } from './helpers.js';

setupTestDb();

const osrm = {
  code: 'Ok',
  routes: [{ distance: 12432.7, duration: 1095, geometry: { coordinates: [[31.05, -17.83], [31.06, -17.84], [31.07, -17.85]] } }],
};
const ok = (body: unknown) => new Response(JSON.stringify(body), { status: 200 });
const q = '?fromLat=-17.8&fromLon=31.0&toLat=-17.83&toLon=31.05';

describe('GET /api/route', () => {
  let fetchRoute: ReturnType<typeof vi.fn>;
  let app: ReturnType<typeof createApp>;
  beforeEach(() => {
    fetchRoute = vi.fn(async () => ok(osrm));
    app = createApp({ routeFetch: fetchRoute as unknown as typeof fetch });
  });

  it('requires sign-in', async () => {
    expect((await request(app).get(`/api/route${q}`)).status).toBe(401);
  });

  it('rejects missing or out-of-range coordinates without calling the router', async () => {
    const { agent } = await agentWithLogin(app, 'driver');
    expect((await agent.get('/api/route?fromLat=1')).status).toBe(422);
    expect((await agent.get('/api/route?fromLat=95&fromLon=31&toLat=-17&toLon=31')).status).toBe(422);
    expect((await agent.get('/api/route?fromLat=abc&fromLon=31&toLat=-17&toLon=31')).status).toBe(422);
    expect(fetchRoute).not.toHaveBeenCalled();
  });

  it('returns road distance in km, minutes, and a lat/lon path; OSRM takes lon,lat order', async () => {
    const { agent } = await agentWithLogin(app, 'driver');
    const res = await agent.get(`/api/route${q}`);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ distanceKm: 12.4, durationMin: 18, path: [[-17.83, 31.05], [-17.84, 31.06], [-17.85, 31.07]] });
    expect(String(fetchRoute.mock.calls[0][0])).toContain('/31,-17.8;31.05,-17.83');
  });

  it('404 when there is no road route, 502 when the router is down', async () => {
    const { agent } = await agentWithLogin(app, 'driver');
    fetchRoute.mockResolvedValueOnce(ok({ code: 'NoRoute', routes: [] }));
    expect((await agent.get(`/api/route${q}`)).status).toBe(404);
    fetchRoute.mockRejectedValueOnce(new Error('down'));
    const res = await agent.get('/api/route?fromLat=-18&fromLon=30&toLat=-19&toLon=29');
    expect(res.status).toBe(502);
    expect(res.body.error).toMatch(/enter the mileage yourself/i);
  });

  it('caches the same route', async () => {
    const { agent } = await agentWithLogin(app, 'driver');
    await agent.get(`/api/route${q}`);
    await agent.get(`/api/route${q}`);
    expect(fetchRoute).toHaveBeenCalledTimes(1);
  });
});
