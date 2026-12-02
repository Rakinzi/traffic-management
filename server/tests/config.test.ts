import { describe, expect, it } from 'vitest';
import { loadConfig } from '../src/config.js';

const base = { JWT_SECRET: 'x'.repeat(32) };

describe('loadConfig', () => {
  it('allows the default admin password outside production', () => {
    expect(() => loadConfig({ ...base, NODE_ENV: 'development' })).not.toThrow();
  });

  it('rejects the default admin password in production', () => {
    expect(() => loadConfig({ ...base, NODE_ENV: 'production' })).toThrow(/ADMIN_PASSWORD/);
  });

  it('rejects a short admin password in production', () => {
    expect(() => loadConfig({ ...base, NODE_ENV: 'production', ADMIN_PASSWORD: 'short' })).toThrow(/ADMIN_PASSWORD/);
  });

  it('accepts a strong admin password in production', () => {
    const c = loadConfig({ ...base, NODE_ENV: 'production', ADMIN_PASSWORD: 'a-long-unique-passphrase-9' });
    expect(c.isProd).toBe(true);
  });
});
