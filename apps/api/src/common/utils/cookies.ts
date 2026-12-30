import { randomBytes } from 'crypto';
import { Request } from 'express';

export const ACCESS_COOKIE = 'access_token';
export const REFRESH_COOKIE = 'refresh_token';
export const CSRF_COOKIE = 'csrf_token';
export const CSRF_HEADER = 'x-csrf-token';
export const ACCESS_MAX_AGE_MS = 15 * 60 * 1000;
export const REFRESH_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * Minimal cookie header parser. Avoids requiring an extra runtime dependency
 * while remaining compatible with standard `name=value; name2=value2` cookies.
 */
export function readCookie(request: Request | undefined, name: string): string | undefined {
  const header = request?.headers?.cookie;
  if (!header) return undefined;
  for (const part of header.split(';')) {
    const [rawName, ...rest] = part.trim().split('=');
    if (rawName === name) {
      const value = rest.join('=');
      if (!value) return undefined;
      try {
        return decodeURIComponent(value);
      } catch {
        return value;
      }
    }
  }
  return undefined;
}

export function authCookieOptions(maxAge: number) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict' as const,
    path: '/',
    maxAge,
  };
}

export function generateCsrfToken(): string {
  return randomBytes(32).toString('hex');
}

export function csrfCookieOptions(maxAge: number = REFRESH_MAX_AGE_MS) {
  return {
    // Readable by same-origin JavaScript so it can be echoed in X-CSRF-Token.
    httpOnly: false,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict' as const,
    path: '/',
    maxAge,
  };
}
