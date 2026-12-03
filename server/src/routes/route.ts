import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth.js';

// OSRM's public demo server: free OpenStreetMap road routing, fine for an internal app's light use.
const ENDPOINT = 'https://router.project-osrm.org/route/v1/driving';
const USER_AGENT = 'DicommTraffic/1.0 (Dicomm McCann internal portal)';
const CACHE_MAX = 500;
const CACHE_TTL_MS = 60 * 60_000;

const coord = (min: number, max: number) => z.coerce.number().min(min).max(max);
const querySchema = z.object({
  fromLat: coord(-90, 90),
  fromLon: coord(-180, 180),
  toLat: coord(-90, 90),
  toLon: coord(-180, 180),
});

interface RouteResult {
  distanceKm: number;
  durationMin: number;
  /** [lat, lon] pairs, ready for a map polyline. */
  path: [number, number][];
}

export function routeRouter(fetchRoute: typeof fetch): Router {
  const router = Router();
  router.use(requireAuth);
  const cache = new Map<string, { at: number; result: RouteResult }>();

  router.get('/', async (req, res) => {
    const parsed = querySchema.safeParse(req.query);
    if (!parsed.success) return void res.status(422).json({ error: 'Provide fromLat, fromLon, toLat and toLon' });
    const { fromLat, fromLon, toLat, toLon } = parsed.data;

    // About 10 m precision is plenty for a road distance and lets nearby GPS fixes share a cache entry.
    const key = [fromLat, fromLon, toLat, toLon].map((n) => n.toFixed(4)).join(',');
    const hit = cache.get(key);
    if (hit && Date.now() - hit.at < CACHE_TTL_MS) return void res.json(hit.result);

    try {
      const url = `${ENDPOINT}/${fromLon},${fromLat};${toLon},${toLat}?overview=simplified&geometries=geojson`;
      const upstream = await fetchRoute(url, { headers: { 'User-Agent': USER_AGENT }, signal: AbortSignal.timeout(6000) });
      if (!upstream.ok) throw new Error(`router ${upstream.status}`);
      const data = (await upstream.json()) as {
        code?: string;
        routes?: { distance: number; duration: number; geometry: { coordinates: [number, number][] } }[];
      };
      const route = data.routes?.[0];
      if (data.code !== 'Ok' || !route) return void res.status(404).json({ error: 'No road route found to that place' });
      const result: RouteResult = {
        distanceKm: Math.round(route.distance / 100) / 10,
        durationMin: Math.round(route.duration / 60),
        path: route.geometry.coordinates.map(([lon, lat]) => [lat, lon]),
      };
      if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value!);
      cache.set(key, { at: Date.now(), result });
      res.json(result);
    } catch {
      res.status(502).json({ error: 'Route lookup is unavailable. You can enter the mileage yourself.' });
    }
  });

  return router;
}
