/**
 * Unit tests for TenantContextMiddleware.
 * Verifies tenant context is extracted from authenticated user and stored.
 */
import { TenantContextMiddleware } from '../../common/middleware/tenant-context.middleware';
import { clearTenantContext, getTenantContext } from '../../common/utils/tenant-context';

describe('TenantContextMiddleware', () => {
  let middleware: TenantContextMiddleware;

  beforeEach(() => {
    middleware = new TenantContextMiddleware();
    clearTenantContext();
  });

  const mockReq = (user: any, path: string) =>
    ({
      originalUrl: path,
      url: path,
      user,
    } as any);

  const mockRes = () => {
    const listeners: { finish: () => void }[] = [];
    return {
      on: (event: string, fn: () => void) => {
        if (event === 'finish') listeners.push({ finish: fn });
      },
      emitFinish: () => {
        listeners.forEach((l) => l.finish());
      },
    } as any;
  };

  const mockNext = jest.fn();

  it('sets tenant context from authenticated user', () => {
    const req = mockReq({ tenantId: 'tenant-1', id: 'user-1' }, '/api/v1/incidents');
    const res = mockRes();
    middleware.use(req, res, mockNext);
    expect(getTenantContext()).toEqual({ tenantId: 'tenant-1', userId: 'user-1' });
    expect(mockNext).toHaveBeenCalled();
  });

  it('context persists during request processing', () => {
    const req = mockReq({ tenantId: 'tenant-1', id: 'user-1' }, '/api/v1/incidents');
    const res = mockRes();
    middleware.use(req, res, mockNext);
    expect(getTenantContext().tenantId).toBe('tenant-1');
    expect(getTenantContext().userId).toBe('user-1');
    // Context persists after response finish handler (no explicit exit in v24)
    res.emitFinish();
    expect(getTenantContext().tenantId).toBe('tenant-1');
  });

  it('sets empty tenant context for users without tenantId', () => {
    const req = mockReq({ id: 'user-1' }, '/api/v1/incidents');
    const res = mockRes();
    middleware.use(req, res, mockNext);
    expect(getTenantContext().tenantId).toBe('');
    expect(getTenantContext().userId).toBe('user-1');
  });

  it('skips tenant context for exempt auth paths', () => {
    const req = mockReq({ tenantId: 'tenant-1', id: 'user-1' }, '/api/v1/auth/login');
    const res = mockRes();
    middleware.use(req, res, mockNext);
    expect(getTenantContext()).toEqual({ tenantId: null, userId: null });
  });

  it('skips tenant context for health endpoints', () => {
    const req = mockReq({ tenantId: 'tenant-1', id: 'user-1' }, '/api/v1/health');
    const res = mockRes();
    middleware.use(req, res, mockNext);
    expect(getTenantContext()).toEqual({ tenantId: null, userId: null });
  });
});
