import { UnauthorizedException } from '@nestjs/common';
import {
  JwtStrategy,
  extractAccessTokenFromCookie,
} from '../../modules/auth/strategies/jwt.strategy';

describe('JwtStrategy', () => {
  const config = { get: jest.fn().mockReturnValue('test-access-secret-min-32-chars!!') } as any;
  const strategy = new JwtStrategy(config);

  it('extracts the access token from the access_token cookie', () => {
    const req = { headers: { cookie: 'theme=dark; access_token=abc.def.ghi' } } as any;
    expect(extractAccessTokenFromCookie(req)).toBe('abc.def.ghi');
    expect(extractAccessTokenFromCookie(undefined)).toBeNull();
    expect(extractAccessTokenFromCookie({ headers: {} } as any)).toBeNull();
  });

  it('normalizes a valid access token payload', async () => {
    await expect(
      strategy.validate({
        sub: 'user-1',
        email: 'user@acme.com',
        tenantId: 'tenant-1',
        roles: ['admin'],
        permissions: ['tickets:read'],
        type: 'access',
      })
    ).resolves.toEqual({
      id: 'user-1',
      email: 'user@acme.com',
      tenantId: 'tenant-1',
      roles: ['admin'],
      permissions: ['tickets:read'],
    });
  });

  it('defaults missing role/permission arrays to empty arrays', async () => {
    await expect(
      strategy.validate({
        sub: 'user-1',
        email: 'user@acme.com',
        tenantId: 'tenant-1',
        type: 'access',
      } as any)
    ).resolves.toEqual({
      id: 'user-1',
      email: 'user@acme.com',
      tenantId: 'tenant-1',
      roles: [],
      permissions: [],
    });
  });

  it('rejects refresh tokens', async () => {
    await expect(
      strategy.validate({
        sub: 'user-1',
        email: 'user@acme.com',
        tenantId: 'tenant-1',
        type: 'refresh',
      } as any)
    ).rejects.toThrow(UnauthorizedException);
  });

  it('rejects tokens without subject or tenant', async () => {
    await expect(
      strategy.validate({ sub: '', tenantId: 'tenant-1', type: 'access' } as any)
    ).rejects.toThrow(UnauthorizedException);
    await expect(strategy.validate({ sub: 'user-1', type: 'access' } as any)).rejects.toThrow(
      UnauthorizedException
    );
  });
});
