import { buildMeta, cleanObject, parsePagination } from './pagination';

describe('pagination helpers', () => {
  it('applies defaults and clamps page size to 100', () => {
    const p = parsePagination({});
    expect(p.page).toBe(1);
    expect(p.pageSize).toBe(20);
    expect(p.skip).toBe(0);

    const clamped = parsePagination({ page: '0', pageSize: '999' });
    expect(clamped.page).toBe(1);
    expect(clamped.pageSize).toBe(100);
  });

  it('parses search and sort order', () => {
    const p = parsePagination({ q: 'vpn', sortBy: 'priority', sortOrder: 'asc' });
    expect(p.search).toBe('vpn');
    expect(p.sortBy).toBe('priority');
    expect(p.sortOrder).toBe('asc');
  });

  it('builds pagination metadata', () => {
    const meta = buildMeta(25, 2, 10);
    expect(meta).toEqual({ total: 25, page: 2, pageSize: 10, totalPages: 3 });
  });

  it('removes empty values from filter objects', () => {
    expect(cleanObject({ a: 'x', b: '', c: null, d: undefined, e: 0 })).toEqual({ a: 'x', e: 0 });
  });
});
