import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';

/** Where uploaded images live. Keys look like `cars/<id>.webp`; swap the driver for S3 or R2 without touching routes. */
export interface ImageStore {
  put(key: string, data: Buffer): Promise<void>;
  get(key: string): Promise<Buffer | null>;
  remove(key: string): Promise<void>;
}

export function diskImageStore(root: string): ImageStore {
  const base = path.resolve(root);
  const resolve = (key: string) => {
    const full = path.resolve(base, key);
    if (!full.startsWith(base + path.sep)) throw new Error('Invalid image key');
    return full;
  };
  return {
    async put(key, data) {
      const file = resolve(key);
      await mkdir(path.dirname(file), { recursive: true });
      await writeFile(file, data);
    },
    async get(key) {
      try {
        return await readFile(resolve(key));
      } catch (err) {
        if ((err as NodeJS.ErrnoException).code === 'ENOENT') return null;
        throw err;
      }
    },
    async remove(key) {
      await rm(resolve(key), { force: true });
    },
  };
}

/**
 * Supabase Storage through its REST API, so no extra package is needed. The bucket stays private: photos are still
 * served through the API's own login check, and only this server holds the service key.
 */
export function supabaseImageStore(opts: { url: string; serviceKey: string; bucket: string }, fetchFn: typeof fetch = fetch): ImageStore {
  const base = `${opts.url.replace(/\/+$/, '')}/storage/v1/object/${encodeURIComponent(opts.bucket)}`;
  const objectUrl = (key: string) => `${base}/${key.split('/').map(encodeURIComponent).join('/')}`;
  const auth = { Authorization: `Bearer ${opts.serviceKey}`, apikey: opts.serviceKey };
  const fail = async (what: string, res: Response) => new Error(`Supabase storage ${what} failed (${res.status}): ${(await res.text()).slice(0, 200)}`);
  return {
    async put(key, data) {
      const res = await fetchFn(objectUrl(key), {
        method: 'POST',
        headers: { ...auth, 'Content-Type': 'image/webp', 'x-upsert': 'true' },
        body: new Uint8Array(data),
      });
      if (!res.ok) throw await fail('upload', res);
    },
    async get(key) {
      const res = await fetchFn(objectUrl(key), { headers: auth });
      // Supabase reports a missing object as 404, or as 400 with a "not found" body.
      if (res.status === 404) return null;
      if (res.status === 400 && /not.?found/i.test(await res.clone().text())) return null;
      if (!res.ok) throw await fail('download', res);
      return Buffer.from(await res.arrayBuffer());
    },
    async remove(key) {
      const res = await fetchFn(objectUrl(key), { method: 'DELETE', headers: auth });
      if (!res.ok && res.status !== 404) throw await fail('delete', res);
    },
  };
}

/** Supabase when configured, otherwise the local disk. */
export function imageStoreFromEnv(env: NodeJS.ProcessEnv = process.env): ImageStore {
  if (env.SUPABASE_URL && env.SUPABASE_SERVICE_ROLE_KEY) {
    return supabaseImageStore({ url: env.SUPABASE_URL, serviceKey: env.SUPABASE_SERVICE_ROLE_KEY, bucket: env.SUPABASE_STORAGE_BUCKET ?? 'dicomm-traffic' });
  }
  return diskImageStore(env.UPLOAD_DIR ?? './uploads');
}
