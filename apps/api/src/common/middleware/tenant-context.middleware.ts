/**
 * Tenant Context Middleware — establishes request-scoped tenant context for
 * PostgreSQL Row-Level Security.
 *
 * Extracts the tenant ID from the authenticated user (set by JwtAuthGuard)
 * and enters it into AsyncLocalStorage for the duration of the request.
 * Uses AsyncLocalStorage.enterWith() so the context stays alive while
 * Express continues through the middleware chain and route handler.
 *
 * A separate TenantRlsMiddleware sets the DB session variable
 * (app.current_tenant_id) for RLS enforcement.
 *
 * Public endpoints (auth, health) skip tenant context.
 */
import { Injectable, NestMiddleware } from '@nestjs/common';
import { NextFunction, Request, Response } from 'express';
import { tenantContextStorage } from '../utils/tenant-context';

// Endpoints that don't require tenant context
const TENANT_EXEMPT_PATHS = new Set([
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
  '/api',
]);

@Injectable()
export class TenantContextMiddleware implements NestMiddleware {
  use(req: Request, _res: Response, next: NextFunction) {
    const path = (req.originalUrl || req.url || '').split('?')[0];

    // Skip tenant context for exempt paths
    if (TENANT_EXEMPT_PATHS.has(path)) {
      return next();
    }

    const user = (req as any).user;

    const store = {
      tenantId: user?.tenantId ?? '',
      userId: user?.id ?? '',
    };

    // Enter the AsyncLocalStorage context — stays alive while the request
    // is being processed. Cleaned up via garbage collection after the request.
    tenantContextStorage.enterWith(store);

    next();
  }
}
