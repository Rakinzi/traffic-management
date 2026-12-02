import { describe, expect, it } from 'vitest';
import { escapeRegex, paginated, parseListQuery } from '../src/services/pagination.js';

describe('parseListQuery', () => {
  it('clamps pageSize to 100 and page to 1', () => {
    const r = parseListQuery({ pageSize: '100000', page: '-3' });
    expect(r.pageSize).toBe(100);
    expect(r.page).toBe(1);
  });

  it('defaults to page 1, pageSize 20, status all, empty q', () => {
    expect(parseListQuery({})).toEqual({ page: 1, pageSize: 20, q: '', status: 'all' });
  });

  it('ignores garbage numbers and unknown status', () => {
    const r = parseListQuery({ page: 'abc', pageSize: 'xyz', status: 'weird' });
    expect(r).toEqual({ page: 1, pageSize: 20, q: '', status: 'all' });
  });

  it('keeps q as a trimmed string, capped at 100 chars', () => {
    expect(parseListQuery({ q: '  hi  ' }).q).toBe('hi');
    expect(parseListQuery({ q: 'a'.repeat(500) }).q).toHaveLength(100);
    expect(parseListQuery({ q: ['x', 'y'] as unknown as string }).q).toBe('');
  });
});

describe('escapeRegex', () => {
  it('escapes regex metacharacters', () => {
    expect(new RegExp(escapeRegex('.*')).test('abc')).toBe(false);
    expect(new RegExp(escapeRegex('a.b')).test('a.b')).toBe(true);
  });
});

describe('paginated', () => {
  it('wraps items with paging info', () => {
    expect(paginated(['a'], 41, 2, 20)).toEqual({ items: ['a'], total: 41, page: 2, pageSize: 20 });
  });

  it('clamps an absurd page number so Mongo never gets an impossible skip', () => {
    expect(parseListQuery({ page: '99999999999999999999' }).page).toBeLessThanOrEqual(10_000);
    expect(parseListQuery({ page: '1e999' }).page).toBe(1);
  });
});
