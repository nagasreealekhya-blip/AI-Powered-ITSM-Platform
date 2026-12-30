/**
 * Tenant RLS Middleware — sets `app.current_tenant_id` at the session level
 * for each request, enabling PostgreSQL Row-Level Security (RLS) policies
 * to filter rows to the caller's tenant.
 *
 * This is defense-in-depth: application-level tenant filtering (in services)
 * remains the primary enforcement, and RLS provides a database-level safety
 * net that catches any missed `WHERE tenantId` clauses.
 *
 * The setting is reset to an empty string after the response completes, so
 * connection pool reuse doesn't leak tenant context between requests.
 *
 * Public endpoints (auth, health) skip this — they operate on reference data
 * or don't touch tenant-owned tables.
 */
import { Injectable, NestMiddleware } from '@nestjs/common';
import { NextFunction, Request, Response } from 'express';
import { DataSource } from 'typeorm';
import {
  setTenantContext,
  clearTenantContext,
  getTenantContext,
} from '../utils/tenant-context';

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
export class TenantRlsMiddleware implements NestMiddleware {
  private readonly dataSource: DataSource;

  constructor(dataSource: DataSource) {
    this.dataSource = dataSource;
  }

  async use(req: Request, _res: Response, next: NextFunction) {
    const path = (req.originalUrl || req.url || '').split('?')[0];

    // Skip tenant context for exempt paths
    if (TENANT_EXEMPT_PATHS.has(path)) {
      return next();
    }

    const { tenantId } = getTenantContext();

    // Set the tenant ID at the session level for this request's queries
    if (tenantId) {
      try {
        await this.dataSource.query(
          `SET app.current_tenant_id = $1`,
          [tenantId]
        );
      } catch (error) {
        // If setting fails (e.g., connection issue), continue — app-level
        // filtering is the primary enforcement
        console.warn(`Failed to set tenant context: ${(error as Error).message}`);
      }
    }

    // Reset tenant context after response completes
    _res.on('finish', async () => {
      try {
        await this.dataSource.query(`SET app.current_tenant_id = ''`);
      } catch {
        // Ignore reset errors — connection may be recycled
      }
      clearTenantContext();
    });

    next();
  }
}
