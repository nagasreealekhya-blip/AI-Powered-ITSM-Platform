/**
 * Unit tests for the tenant context utility.
 * Verifies AsyncLocalStorage-based context storage and retrieval.
 */
import {
  getTenantContext,
  runWithTenantContext,
  setTenantContext,
  clearTenantContext,
} from '../../common/utils/tenant-context';

describe('tenant context', () => {
  it('returns null context outside of a request', () => {
    const ctx = getTenantContext();
    expect(ctx.tenantId).toBeNull();
    expect(ctx.userId).toBeNull();
  });

  it('stores and retrieves context via runWithTenantContext', () => {
    let inner: ReturnType<typeof getTenantContext> | null = null;
    runWithTenantContext('tenant-1', 'user-1', () => {
      inner = getTenantContext();
    });
    expect(inner).toEqual({ tenantId: 'tenant-1', userId: 'user-1' });
  });

  it('context is cleared after runWithTenantContext completes', () => {
    runWithTenantContext('tenant-1', 'user-1', () => {
      // nested context
      runWithTenantContext('tenant-2', 'user-2', () => {
        expect(getTenantContext()).toEqual({ tenantId: 'tenant-2', userId: 'user-2' });
      });
      // back to outer context
      expect(getTenantContext()).toEqual({ tenantId: 'tenant-1', userId: 'user-1' });
    });
    // cleared after outer completes
    expect(getTenantContext()).toEqual({ tenantId: null, userId: null });
  });

  it('setTenantContext updates the current store', () => {
    runWithTenantContext('tenant-1', 'user-1', () => {
      setTenantContext('tenant-2', 'user-2');
      expect(getTenantContext()).toEqual({ tenantId: 'tenant-2', userId: 'user-2' });
    });
  });

  it('clearTenantContext clears the current store', () => {
    runWithTenantContext('tenant-1', 'user-1', () => {
      clearTenantContext();
      expect(getTenantContext()).toEqual({ tenantId: null, userId: null });
    });
  });
});
