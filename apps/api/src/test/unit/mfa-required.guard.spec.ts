/**
 * Unit tests for MfaRequiredGuard — enforces MFA for privileged roles.
 */
import { MfaRequiredGuard } from '../../common/guards/mfa-required.guard';
import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';

describe('MfaRequiredGuard', () => {
  let guard: MfaRequiredGuard;
  let reflector: Reflector;

  beforeEach(() => {
    reflector = new Reflector();
    guard = new MfaRequiredGuard(reflector);
  });

  const mockContext = (user: any, path: string): ExecutionContext => ({
    switchToHttp: () => ({
      getRequest: () => ({ user, originalUrl: path, url: path }),
    }),
    getHandler: () => ({}),
    getClass: () => ({}),
  } as any);

  it('allows access for non-privileged roles without MFA', () => {
    const ctx = mockContext({ roles: ['requester'], mfaEnabled: false }, '/api/v1/incidents');
    expect(guard.canActivate(ctx)).toBe(true);
  });

  it('allows access for privileged roles WITH MFA', () => {
    const ctx = mockContext({ roles: ['admin'], mfaEnabled: true }, '/api/v1/incidents');
    expect(guard.canActivate(ctx)).toBe(true);
  });

  it('denies access for privileged roles WITHOUT MFA', () => {
    const ctx = mockContext({ roles: ['admin'], mfaEnabled: false }, '/api/v1/incidents');
    expect(() => guard.canActivate(ctx)).toThrow(ForbiddenException);
  });

  it('denies access for manager role without MFA', () => {
    const ctx = mockContext({ roles: ['manager'], mfaEnabled: false }, '/api/v1/changes');
    expect(() => guard.canActivate(ctx)).toThrow(ForbiddenException);
  });

  it('exempts auth endpoints even for privileged users without MFA', () => {
    const ctx = mockContext({ roles: ['admin'], mfaEnabled: false }, '/api/v1/auth/mfa/setup');
    expect(guard.canActivate(ctx)).toBe(true);
  });

  it('exempts login endpoint for privileged users without MFA', () => {
    const ctx = mockContext({ roles: ['admin'], mfaEnabled: false }, '/api/v1/auth/login');
    expect(guard.canActivate(ctx)).toBe(true);
  });

  it('exempts health endpoints', () => {
    const ctx = mockContext({ roles: ['admin'], mfaEnabled: false }, '/api/v1/health');
    expect(guard.canActivate(ctx)).toBe(true);
  });

  it('allows access when no user is present (public endpoints)', () => {
    const ctx = mockContext(undefined, '/api/v1/health');
    expect(guard.canActivate(ctx)).toBe(true);
  });

  it('matches role case-sensitively', () => {
    const ctx = mockContext({ roles: ['Admin'], mfaEnabled: false }, '/api/v1/incidents');
    expect(guard.canActivate(ctx)).toBe(true);
  });
});
