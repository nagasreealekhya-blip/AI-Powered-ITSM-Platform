/**
 * Audit Interceptor — automatically logs all API mutations to the audit_logs table.
 * Captures: action, entity type, entity ID, old/new values, user, tenant, IP, user agent.
 */
import { Injectable, NestInterceptor, ExecutionContext, CallHandler, Logger } from '@nestjs/common';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';
import { DataSource } from 'typeorm';
import { redact } from '../utils/redaction';

interface AuditContext {
  userId?: string;
  tenantId?: string;
  action?: string;
  entityType?: string;
  entityId?: string;
  metadata?: Record<string, unknown>;
  ipAddress?: string;
  userAgent?: string;
}

@Injectable()
export class AuditInterceptor implements NestInterceptor {
  private readonly logger = new Logger(AuditInterceptor.name);

  constructor(private dataSource: DataSource) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const request = context.switchToHttp().getRequest();
    const response = context.switchToHttp().getResponse();

    const user = request.user as any;
    const auditContext: AuditContext = {
      userId: user?.id,
      tenantId: user?.tenantId,
      action: `${request.method} ${request.route?.path ?? request.url}`,
      entityType: request.params?.entityType,
      entityId: request.params?.id,
      ipAddress: request.ip,
      userAgent: request.get('user-agent'),
      metadata: {
        body: request.method !== 'GET' ? redact(request.body) : undefined,
        query: redact(request.query),
      },
    };

    const startTime = Date.now();

    return next.handle().pipe(
      tap(async (responseData: any) => {
        try {
          // Only audit mutations (POST, PUT, PATCH, DELETE)
          if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(request.method)) {
            return;
          }

          auditContext.entityId =
            auditContext.entityId ??
            responseData?.id ??
            responseData?.data?.id ??
            request.params?.id;

          auditContext.metadata = {
            ...auditContext.metadata,
            responseStatus: response.statusCode,
            responseData: redact(responseData),
            durationMs: Date.now() - startTime,
          };

          await this.dataSource.query(
            `INSERT INTO audit_logs (id, tenant_id, user_id, action, entity_type, entity_id, metadata, ip_address, user_agent, created_at)
             VALUES (gen_random_uuid(), $1, $2, $3, $4, $5, $6, $7, $8, NOW())`,
            [
              auditContext.tenantId,
              auditContext.userId,
              auditContext.action,
              auditContext.entityType,
              auditContext.entityId,
              JSON.stringify(auditContext.metadata),
              auditContext.ipAddress,
              auditContext.userAgent,
            ]
          );
        } catch (error) {
          // Never fail the request due to audit logging
          this.logger.error(`Audit logging failed: ${(error as Error).message}`);
        }
      })
    );
  }
}
