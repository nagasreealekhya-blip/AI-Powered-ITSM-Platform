export interface PageQuery {
  page?: string | number;
  pageSize?: string | number;
  limit?: string | number;
  q?: string;
  search?: string;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export interface ParsedPagination {
  page: number;
  pageSize: number;
  skip: number;
  take: number;
  search?: string;
  sortBy?: string;
  sortOrder: 'asc' | 'desc';
}

export function parsePagination(query: PageQuery): ParsedPagination {
  const page = Math.max(1, Number(query.page) || 1);
  const rawSize = Number(query.pageSize ?? query.limit) || 20;
  const pageSize = Math.min(100, Math.max(1, rawSize));
  const search = (query.q ?? query.search ?? '').toString().trim() || undefined;
  const sortOrder = query.sortOrder === 'asc' ? 'asc' : 'desc';
  const sortBy = query.sortBy ? String(query.sortBy) : undefined;
  return { page, pageSize, skip: (page - 1) * pageSize, take: pageSize, search, sortBy, sortOrder };
}

export function buildMeta(total: number, page: number, pageSize: number) {
  return { total, page, pageSize, totalPages: Math.max(1, Math.ceil(total / pageSize)) };
}

/** Remove undefined / empty-string keys so Prisma `where` stays clean. */
export function cleanObject<T extends Record<string, unknown>>(obj: T): Partial<T> {
  return Object.fromEntries(
    Object.entries(obj).filter(([, v]) => v !== undefined && v !== null && v !== ''),
  ) as Partial<T>;
}
