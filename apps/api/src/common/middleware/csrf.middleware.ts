import { ForbiddenException, Injectable, NestMiddleware } from '@nestjs/common';
import { NextFunction, Request, Response } from 'express';
import { timingSafeEqual } from 'crypto';
import { CSRF_COOKIE, CSRF_HEADER, readCookie } from '../utils/cookies';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

// These endpoints establish or bootstrap a session and cannot require an
// already-issued CSRF token. Every other cookie-authenticated mutation does.
const CSRF_EXEMPT_PATHS = new Set([
  '/api/v1/auth/login',
  '/api/v1/auth/register',
  '/api/v1/auth/mfa/verify',
]);

function tokensMatch(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

/**
 * Double-submit cookie CSRF protection for cookie-authenticated mutations.
 * Bearer-token requests (non-browser clients) are not vulnerable to CSRF and
 * are allowed through without a CSRF header.
 */
@Injectable()
export class CsrfMiddleware implements NestMiddleware {
  use(req: Request, _res: Response, next: NextFunction) {
    if (SAFE_METHODS.has(req.method)) {
      return next();
    }

    const authorization = req.headers.authorization;
    if (typeof authorization === 'string' && authorization.startsWith('Bearer ')) {
      return next();
    }

    const path = (req.originalUrl || req.url || '').split('?')[0];
    if (!path.startsWith('/api/')) {
      return next();
    }

    const hasSessionCookie =
      readCookie(req, 'access_token') !== undefined ||
      readCookie(req, 'refresh_token') !== undefined;
    if (!hasSessionCookie || CSRF_EXEMPT_PATHS.has(path)) {
      return next();
    }

    const cookieToken = readCookie(req, CSRF_COOKIE);
    const rawHeader = req.headers[CSRF_HEADER];
    const headerToken = Array.isArray(rawHeader) ? rawHeader[0] : rawHeader;

    if (!cookieToken || !headerToken || !tokensMatch(cookieToken, headerToken)) {
      throw new ForbiddenException('Invalid or missing CSRF token');
    }

    return next();
  }
}
