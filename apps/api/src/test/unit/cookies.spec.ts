import {
  ACCESS_COOKIE,
  ACCESS_MAX_AGE_MS,
  CSRF_COOKIE,
  REFRESH_COOKIE,
  authCookieOptions,
  csrfCookieOptions,
  generateCsrfToken,
  readCookie,
} from '../../common/utils/cookies';

describe('cookie helpers', () => {
  const originalNodeEnv = process.env.NODE_ENV;

  afterEach(() => {
    process.env.NODE_ENV = originalNodeEnv;
  });

  it('reads a named cookie from the Cookie header', () => {
    const req = {
      headers: { cookie: `${ACCESS_COOKIE}=abc.def; ${REFRESH_COOKIE}=xyz` },
    } as any;
    expect(readCookie(req, ACCESS_COOKIE)).toBe('abc.def');
    expect(readCookie(req, REFRESH_COOKIE)).toBe('xyz');
  });

  it('decodes URI-encoded cookie values', () => {
    const req = { headers: { cookie: 'name=hello%20world' } } as any;
    expect(readCookie(req, 'name')).toBe('hello world');
  });

  it('returns undefined for missing header, missing cookie, or empty value', () => {
    expect(readCookie(undefined, ACCESS_COOKIE)).toBeUndefined();
    expect(readCookie({ headers: {} } as any, ACCESS_COOKIE)).toBeUndefined();
    expect(readCookie({ headers: { cookie: 'other=1' } } as any, ACCESS_COOKIE)).toBeUndefined();
    expect(
      readCookie({ headers: { cookie: `${ACCESS_COOKIE}=` } } as any, ACCESS_COOKIE)
    ).toBeUndefined();
  });

  it('generates unique hex CSRF tokens', () => {
    const a = generateCsrfToken();
    const b = generateCsrfToken();
    expect(a).toMatch(/^[0-9a-f]{64}$/);
    expect(b).toMatch(/^[0-9a-f]{64}$/);
    expect(a).not.toBe(b);
  });

  it('marks auth cookies HttpOnly with SameSite=Strict and secure in production', () => {
    process.env.NODE_ENV = 'production';
    const options = authCookieOptions(ACCESS_MAX_AGE_MS);
    expect(options).toMatchObject({
      httpOnly: true,
      secure: true,
      sameSite: 'strict',
      path: '/',
      maxAge: ACCESS_MAX_AGE_MS,
    });
  });

  it('keeps the CSRF cookie readable by same-origin JavaScript', () => {
    process.env.NODE_ENV = 'development';
    const options = csrfCookieOptions();
    expect(options.httpOnly).toBe(false);
    expect(options.secure).toBe(false);
    expect(options.sameSite).toBe('strict');
    expect(CSRF_COOKIE).toBe('csrf_token');
  });
});
