import { ForbiddenException } from '@nestjs/common';
import { CsrfMiddleware } from '../../common/middleware/csrf.middleware';

function makeReq(overrides: Record<string, any> = {}): any {
  return {
    method: 'POST',
    originalUrl: '/api/v1/incidents',
    url: '/api/v1/incidents',
    headers: {},
    ...overrides,
  };
}

function run(req: any) {
  const middleware = new CsrfMiddleware();
  const next = jest.fn();
  const res = {} as any;
  const execute = () => middleware.use(req, res, next);
  return { execute, next };
}

describe('CsrfMiddleware', () => {
  it('allows safe HTTP methods without a CSRF token', () => {
    for (const method of ['GET', 'HEAD', 'OPTIONS']) {
      const req = makeReq({
        method,
        headers: { cookie: 'access_token=t; csrf_token=c' },
      });
      const { execute, next } = run(req);
      execute();
      expect(next).toHaveBeenCalled();
    }
  });

  it('skips bearer-token requests', () => {
    const req = makeReq({
      headers: {
        authorization: 'Bearer token',
        cookie: 'access_token=t',
      },
    });
    const { execute, next } = run(req);
    execute();
    expect(next).toHaveBeenCalled();
  });

  it('skips non-API paths', () => {
    const req = makeReq({
      originalUrl: '/health',
      url: '/health',
      headers: { cookie: 'access_token=t' },
    });
    const { execute, next } = run(req);
    execute();
    expect(next).toHaveBeenCalled();
  });

  it('skips requests without a session cookie', () => {
    const req = makeReq();
    const { execute, next } = run(req);
    execute();
    expect(next).toHaveBeenCalled();
  });

  it('exempts login, register, and MFA verify bootstrap endpoints', () => {
    for (const path of ['/api/v1/auth/login', '/api/v1/auth/register', '/api/v1/auth/mfa/verify']) {
      const req = makeReq({
        originalUrl: path,
        url: path,
        headers: { cookie: 'csrf_token=x' },
      });
      const { execute, next } = run(req);
      execute();
      expect(next).toHaveBeenCalled();
    }
  });

  it('requires CSRF for cookie-authenticated refresh', () => {
    const req = makeReq({
      originalUrl: '/api/v1/auth/refresh',
      url: '/api/v1/auth/refresh',
      headers: { cookie: 'refresh_token=r; csrf_token=c' },
    });
    const { execute } = run(req);
    expect(execute).toThrow(ForbiddenException);
  });

  it('rejects missing CSRF header', () => {
    const req = makeReq({
      headers: { cookie: 'access_token=t; csrf_token=c' },
    });
    const { execute } = run(req);
    expect(execute).toThrow(ForbiddenException);
  });

  it('rejects mismatched CSRF header and cookie', () => {
    const req = makeReq({
      headers: {
        cookie: 'access_token=t; csrf_token=c',
        'x-csrf-token': 'wrong',
      },
    });
    const { execute } = run(req);
    expect(execute).toThrow(ForbiddenException);
  });

  it('allows matching CSRF header and cookie', () => {
    const req = makeReq({
      headers: {
        cookie: 'access_token=t; csrf_token=c',
        'x-csrf-token': 'c',
      },
    });
    const { execute, next } = run(req);
    execute();
    expect(next).toHaveBeenCalled();
  });
});
