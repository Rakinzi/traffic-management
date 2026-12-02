export type StatusFilter = 'active' | 'inactive' | 'all';

export interface ListQuery {
  page: number;
  pageSize: number;
  q: string;
  status: StatusFilter;
}

const DEFAULT_PAGE_SIZE = 20;
const MAX_PAGE_SIZE = 100;
// Past this the skip would overflow what Mongo accepts; such a page is empty anyway.
const MAX_PAGE = 10_000;
const MAX_Q = 100;

export function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function toInt(value: unknown, fallback: number): number {
  if (typeof value !== 'string') return fallback;
  const n = Number.parseInt(value, 10);
  return Number.isFinite(n) ? n : fallback;
}

export function parseListQuery(query: Record<string, unknown>): ListQuery {
  const page = Math.min(MAX_PAGE, Math.max(1, toInt(query.page, 1)));
  const pageSize = Math.min(MAX_PAGE_SIZE, Math.max(1, toInt(query.pageSize, DEFAULT_PAGE_SIZE)));
  const q = typeof query.q === 'string' ? query.q.trim().slice(0, MAX_Q) : '';
  const status: StatusFilter =
    query.status === 'active' || query.status === 'inactive' ? query.status : 'all';
  return { page, pageSize, q, status };
}

export function statusFilter(status: StatusFilter): { isActive?: boolean } {
  if (status === 'active') return { isActive: true };
  if (status === 'inactive') return { isActive: false };
  return {};
}

export function paginated<T>(items: T[], total: number, page: number, pageSize: number) {
  return { items, total, page, pageSize };
}
