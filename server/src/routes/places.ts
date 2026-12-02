import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';

// Photon is an OpenStreetMap geocoder that, unlike public Nominatim, allows search-as-you-type.
const ENDPOINT = 'https://photon.komoot.io/api/';
const USER_AGENT = 'FleetLogbook/1.0 (Dicomm McCann internal portal)';
const MIN_QUERY = 3;
const CACHE_MAX = 500;
const CACHE_TTL_MS = 10 * 60_000;

interface Place {
  label: string;
  lat: number;
  lon: number;
}
interface Feature {
  geometry?: { coordinates?: [number, number] };
  properties?: Record<string, string | undefined>;
}

function toPlace(f: Feature): Place | null {
  const [lon, lat] = f.geometry?.coordinates ?? [];
  const p = f.properties ?? {};
  if (typeof lat !== 'number' || typeof lon !== 'number') return null;
  const parts = [p.name, p.street, p.city ?? p.district, p.state, p.country].filter((x): x is string => !!x);
  const label = parts.filter((x, i) => parts.indexOf(x) === i).join(', ');
  return label ? { label, lat, lon } : null;
}

export function placesRouter(fetchPlaces: typeof fetch): Router {
  const router = Router();
  router.use(requireAuth);
  const cache = new Map<string, { at: number; items: Place[] }>();

  router.get('/', async (req, res) => {
    const q = String(req.query.q ?? '').trim().slice(0, 100);
    if (q.length < MIN_QUERY) return void res.json({ items: [] });

    const key = q.toLowerCase();
    const hit = cache.get(key);
    if (hit && Date.now() - hit.at < CACHE_TTL_MS) return void res.json({ items: hit.items });

    try {
      const url = `${ENDPOINT}?${new URLSearchParams({ q, limit: '6', lang: 'en' })}`;
      const upstream = await fetchPlaces(url, { headers: { 'User-Agent': USER_AGENT }, signal: AbortSignal.timeout(4000) });
      if (!upstream.ok) throw new Error(`geocoder ${upstream.status}`);
      const data = (await upstream.json()) as { features?: Feature[] };
      const seen = new Set<string>();
      const items = (data.features ?? [])
        .map(toPlace)
        .filter((p): p is Place => !!p && !seen.has(p.label) && !!seen.add(p.label));
      if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value!);
      cache.set(key, { at: Date.now(), items });
      res.json({ items });
    } catch {
      res.status(502).json({ error: 'Place search is unavailable. You can still type the destination.' });
    }
  });

  return router;
}
