import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';

// Photon is an OpenStreetMap geocoder that, unlike public Nominatim, allows search-as-you-type.
const ENDPOINT = 'https://photon.komoot.io/api/';
const USER_AGENT = 'DicommTraffic/1.0 (Dicomm McCann internal portal)';
const NOMINATIM = 'https://nominatim.openstreetmap.org/search';
const MIN_QUERY = 3;
// Zimbabwe-first: the fleet works in Zimbabwe, so "Eastgate" should mean Harare, not Derby.
const ZIMBABWE_BBOX = '25.2,-22.5,33.1,-15.6'; // minLon,minLat,maxLon,maxLat
const HARARE = { lat: '-17.83', lon: '31.05' };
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

function dedupe(places: (Place | null)[]): Place[] {
  const seen = new Set<string>();
  return places.filter((p): p is Place => !!p && !seen.has(p.label) && !!seen.add(p.label));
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
      const photon = async (params: Record<string, string>) => {
        const url = `${ENDPOINT}?${new URLSearchParams({ q, limit: '6', lang: 'en', ...params })}`;
        const upstream = await fetchPlaces(url, { headers: { 'User-Agent': USER_AGENT }, signal: AbortSignal.timeout(4000) });
        if (!upstream.ok) throw new Error(`geocoder ${upstream.status}`);
        const data = (await upstream.json()) as { features?: Feature[] };
        return dedupe((data.features ?? []).map(toPlace));
      };
      // Second source, used only when Photon errors, so a flaky free service does not leave the field silent.
      const nominatim = async () => {
        const url = `${NOMINATIM}?${new URLSearchParams({ q, format: 'jsonv2', limit: '6', countrycodes: 'zw', 'accept-language': 'en' })}`;
        const upstream = await fetchPlaces(url, { headers: { 'User-Agent': USER_AGENT }, signal: AbortSignal.timeout(4000) });
        if (!upstream.ok) throw new Error(`nominatim ${upstream.status}`);
        const rows = (await upstream.json()) as { lat: string; lon: string; display_name: string }[];
        return dedupe(rows.map((r) => ({ label: r.display_name, lat: Number(r.lat), lon: Number(r.lon) })));
      };

      let items: Place[];
      try {
        items = await photon({ bbox: ZIMBABWE_BBOX, ...HARARE });
        // Trips to Beira or Johannesburg still work: only widen when Zimbabwe has nothing.
        if (items.length === 0) items = await photon({});
      } catch {
        items = await nominatim();
      }
      if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value!);
      cache.set(key, { at: Date.now(), items });
      res.json({ items });
    } catch {
      res.status(502).json({ error: 'Place search is unavailable. You can still type the destination.' });
    }
  });

  // A map click turned into an address. This never fails the caller: with no name found the client labels the pin
  // with its coordinates, so picking a place on the map works even when both geocoders are down.
  const reverseCache = new Map<string, string | null>();
  router.get('/reverse', async (req, res) => {
    const lat = Number(req.query.lat);
    const lon = Number(req.query.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) {
      return void res.status(422).json({ error: 'Provide lat and lon' });
    }
    // About 10 m precision, so a pin nudged slightly reuses the answer.
    const key = `${lat.toFixed(4)},${lon.toFixed(4)}`;
    if (reverseCache.has(key)) return void res.json({ label: reverseCache.get(key) });

    const ask = async (url: string) => {
      const upstream = await fetchPlaces(url, { headers: { 'User-Agent': USER_AGENT }, signal: AbortSignal.timeout(4000) });
      if (!upstream.ok) throw new Error(`reverse ${upstream.status}`);
      return upstream.json();
    };
    let label: string | null = null;
    try {
      const data = (await ask(`https://photon.komoot.io/reverse?${new URLSearchParams({ lat: String(lat), lon: String(lon), lang: 'en' })}`)) as { features?: Feature[] };
      label = toPlace(data.features?.[0] ?? {})?.label ?? null;
    } catch {
      try {
        const data = (await ask(`https://nominatim.openstreetmap.org/reverse?${new URLSearchParams({ lat: String(lat), lon: String(lon), format: 'jsonv2', 'accept-language': 'en' })}`)) as { display_name?: string };
        label = data.display_name ?? null;
      } catch {
        return void res.json({ label: null }); // not cached: the service may be back in a moment
      }
    }
    if (reverseCache.size >= CACHE_MAX) reverseCache.delete(reverseCache.keys().next().value!);
    reverseCache.set(key, label);
    res.json({ label });
  });

  return router;
}
