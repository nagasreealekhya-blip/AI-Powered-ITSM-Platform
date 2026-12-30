/**
 * Tenant context — request-scoped tenant ID for multi-tenant isolation.
 *
 * Uses AsyncLocalStorage so the tenant ID is available anywhere in the
 * request call chain (services, repositories, event publishers, etc.)
 * without passing it explicitly through every function.
 *
 * The Express middleware (TenantContextMiddleware) resolves the tenant ID
 * from the authenticated user and stores it in this context. A TypeORM
 * query runner interceptor then issues `SET LOCAL app.current_tenant_id`
 * for every database operation, enabling PostgreSQL Row-Level Security.
 */
import { AsyncLocalStorage } from 'async_hooks';

interface TenantContextStore {
  tenantId: string | null;
  userId: string | null;
}

export const tenantContextStorage = new AsyncLocalStorage<TenantContextStore>();

export interface TenantContext {
  tenantId: string | null;
  userId: string | null;
}

/**
 * Get the current tenant context. Returns { tenantId: null, userId: null }
 * if called outside of a request context.
 */
export function getTenantContext(): TenantContext {
  const store = tenantContextStorage.getStore();
  return {
    tenantId: store?.tenantId ?? null,
    userId: store?.userId ?? null,
  };
}

/**
 * Run a function within a tenant context. Used by middleware and background
 * jobs to establish tenant scope for the duration of the callback.
 */
export function runWithTenantContext<T>(
  tenantId: string | null,
  userId: string | null,
  fn: () => T
): T {
  return tenantContextStorage.run(
    { tenantId, userId },
    fn
  );
}

/**
 * Set the tenant ID on the current context. Used internally by middleware.
 */
export function setTenantContext(tenantId: string, userId: string): void {
  const store = tenantContextStorage.getStore();
  if (store) {
    store.tenantId = tenantId;
    store.userId = userId;
  }
}

/**
 * Clear the tenant context. Used at the end of a request.
 */
export function clearTenantContext(): void {
  const store = tenantContextStorage.getStore();
  if (store) {
    store.tenantId = null;
    store.userId = null;
  }
}
