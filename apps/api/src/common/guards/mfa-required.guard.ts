/**
 * MfaRequiredGuard — enforces MFA for privileged roles (admin, manager).
 *
 * When a user with a privileged role authenticates but has not enabled MFA,
 * access to non-auth, non-MFA endpoints is denied with a 403 and a clear
 * message directing them to enroll in MFA.
 *
 * Exempt paths:
 *   - /api/v1/auth/* (login, register, MFA setup/enable/verify, refresh, logout)
 *   - /api/v1/health (health checks)
 */
import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';

const PRIVILEGED_ROLES = new Set(['admin', 'manager']);

const EXEMPT_PATHS = new Set([
  '/api/v1/auth/login',
  '/api/v1/auth/register',
  '/api/v1/auth/mfa/setup',
  '/api/v1/auth/mfa/enable',
  '/api/v1/auth/mfa/disable',
  '/api/v1/auth/mfa/verify',
  '/api/v1/auth/refresh',
  '/api/v1/auth/logout',
  '/api/v1/health',
  '/health',
]);

@Injectable()
export class MfaRequiredGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest();
    const user = request.user as any;
    const path = (request.originalUrl || request.url || '').split('?')[0];

    // Exempt auth and health endpoints
    if (EXEMPT_PATHS.has(path)) return true;

    // No authenticated user — let other guards handle it
    if (!user) return true;

    // Only enforce for privileged roles
    const roles = Array.isArray(user.roles) ? user.roles : [];
    const isPrivileged = roles.some((r: string) =>
      PRIVILEGED_ROLES.has(r)
    );
    if (!isPrivileged) return true;

    // MFA not enrolled — deny access
    if (!user.mfaEnabled) {
      throw new ForbiddenException(
        'MFA enrollment required for your role. Please set up MFA at /api/v1/auth/mfa/setup'
      );
    }

    return true;
  }
}
