import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { agentWithLogin, setupTestDb } from './helpers.js';

setupTestDb();

const photon = {
  features: [
    { geometry: { coordinates: [31.05, -17.83] }, properties: { name: 'Eastgate Mall', street: 'Robert Mugabe Road', city: 'Harare', country: 'Zimbabwe' } },
    { geometry: { coordinates: [31.04, -17.82] }, properties: { name: 'Harare', state: 'Harare Province', country: 'Zimbabwe' } },
    { geometry: { coordinates: [31.0, -17.8] }, properties: { name: 'Harare', country: 'Zimbabwe' } },
    { geometry: { coordinates: [31.0, -17.8] }, properties: { name: 'Harare', country: 'Zimbabwe' } },
  ],
};
const ok = (body: unknown) => new Response(JSON.stringify(body), { status: 200 });

describe('GET /api/places', () => {
  let fetchPlaces: ReturnType<typeof vi.fn>;
  let app: ReturnType<typeof createApp>;
  beforeEach(() => {
    fetchPlaces = vi.fn(async () => ok(photon));
    app = createApp({ placesFetch: fetchPlaces as unknown as typeof fetch });
  });

  it('requires sign-in', async () => {
    expect((await request(app).get('/api/places?q=harare')).status).toBe(401);
  });

  it('ignores very short queries without calling the geocoder', async () => {
    const { agent } = await agentWithLogin(app, 'driver');
    const res = await agent.get('/api/places?q=ha');
    expect(res.status).toBe(200);
    expect(res.body.items).toEqual([]);
    expect(fetchPlaces).not.toHaveBeenCalled();
  });

  it('maps results to readable labels with coordinates and drops duplicates', async () => {
    const { agent } = await agentWithLogin(app, 'driver');
    const res = await agent.get('/api/places?q=Eastgate');
    expect(res.body.items.map((i: { label: string }) => i.label)).toEqual([
      'Eastgate Mall, Robert Mugabe Road, Harare, Zimbabwe',
      'Harare, Harare Province, Zimbabwe',
      'Harare, Zimbabwe',
    ]);
    expect(res.body.items[0]).toMatchObject({ lat: -17.83, lon: 31.05 });
    const [url, init] = fetchPlaces.mock.calls[0];
    expect(String(url)).toContain('q=Eastgate');
    expect(JSON.stringify((init as RequestInit).headers)).toMatch(/User-Agent/i);
  });

  it('caches repeat searches so the public geocoder is not hammered', async () => {
    const { agent } = await agentWithLogin(app, 'driver');
    await agent.get('/api/places?q=Eastgate');
    await agent.get('/api/places?q=eastgate ');
    expect(fetchPlaces).toHaveBeenCalledTimes(1);
  });

  it('answers 502 when the geocoder fails, so the form can fall back to typing', async () => {
    fetchPlaces.mockRejectedValue(new Error('down'));
    const { agent } = await agentWithLogin(app, 'driver');
    const res = await agent.get('/api/places?q=Bulawayo');
    expect(res.status).toBe(502);
    expect(res.body.error).toMatch(/type the destination/i);
  });

  it('searches Zimbabwe first, biased to Harare', async () => {
    const { agent } = await agentWithLogin(app, 'driver');
    await agent.get('/api/places?q=Eastgate');
    const url = new URL(String(fetchPlaces.mock.calls[0][0]));
    expect(url.searchParams.get('bbox')).toBe('25.2,-22.5,33.1,-15.6');
    expect(url.searchParams.get('lat')).toBe('-17.83');
    expect(url.searchParams.get('lon')).toBe('31.05');
    expect(fetchPlaces).toHaveBeenCalledTimes(1);
  });

  it('falls back to a worldwide search only when Zimbabwe has no match', async () => {
    fetchPlaces.mockResolvedValueOnce(ok({ features: [] })).mockResolvedValueOnce(ok(photon));
    const { agent } = await agentWithLogin(app, 'driver');
    const res = await agent.get('/api/places?q=Beira');
    expect(fetchPlaces).toHaveBeenCalledTimes(2);
    expect(new URL(String(fetchPlaces.mock.calls[1][0])).searchParams.has('bbox')).toBe(false);
    expect(res.body.items.length).toBeGreaterThan(0);
  });

  it('falls back to Nominatim when Photon is down, so suggestions are not silent', async () => {
    fetchPlaces
      .mockRejectedValueOnce(new Error('photon down'))
      .mockResolvedValueOnce(ok([{ lat: '-17.83', lon: '31.05', display_name: 'Eastgate Mall, Harare, Zimbabwe' }]));
    const { agent } = await agentWithLogin(app, 'driver');
    const res = await agent.get('/api/places?q=Eastgate');
    expect(res.status).toBe(200);
    expect(res.body.items).toEqual([{ label: 'Eastgate Mall, Harare, Zimbabwe', lat: -17.83, lon: 31.05 }]);
    const url = new URL(String(fetchPlaces.mock.calls[1][0]));
    expect(url.hostname).toBe('nominatim.openstreetmap.org');
    expect(url.searchParams.get('countrycodes')).toBe('zw');
  });
});

describe('GET /api/places/reverse', () => {
  const photonReverse = { features: [{ geometry: { coordinates: [31.05, -17.83] }, properties: { name: 'Eastgate Mall', city: 'Harare', country: 'Zimbabwe' } }] };
  const login = async (fetchPlaces: ReturnType<typeof vi.fn>) => agentWithLogin(createApp({ placesFetch: fetchPlaces as unknown as typeof fetch }), 'driver');

  it('names the spot that was clicked', async () => {
    const { agent } = await login(vi.fn(async () => ok(photonReverse)));
    const res = await agent.get('/api/places/reverse?lat=-17.83&lon=31.05');
    expect(res.body).toEqual({ label: 'Eastgate Mall, Harare, Zimbabwe' });
  });

  it('falls back to Nominatim when Photon is down', async () => {
    const f = vi.fn(async (url: string) => (String(url).includes('photon') ? new Response('', { status: 503 }) : ok({ display_name: 'Borrowdale, Harare' })));
    const { agent } = await login(f);
    expect((await agent.get('/api/places/reverse?lat=-17.7&lon=31.1')).body).toEqual({ label: 'Borrowdale, Harare' });
  });

  it('never fails the caller: with both services down it answers with no label', async () => {
    const { agent } = await login(vi.fn(async () => new Response('', { status: 503 })));
    const res = await agent.get('/api/places/reverse?lat=-17.5&lon=31.2');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ label: null });
  });

  it('rejects bad coordinates and signed-out callers', async () => {
    const { agent } = await login(vi.fn());
    expect((await agent.get('/api/places/reverse?lat=abc&lon=31')).status).toBe(422);
    expect((await agent.get('/api/places/reverse?lat=95&lon=31')).status).toBe(422);
    expect((await request(createApp()).get('/api/places/reverse?lat=-17&lon=31')).status).toBe(401);
  });
});
