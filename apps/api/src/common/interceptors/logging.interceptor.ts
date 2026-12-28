/**
 * Logging interceptor — correlation IDs, request duration, structured logs.
 */
import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
  Logger,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';

@Injectable()
export class LoggingInterceptor implements NestInterceptor {
  private readonly logger = new Logger(LoggingInterceptor.name);

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const req = context.switchToHttp().getRequest();
    const { method, url, ip } = req;
    const userId = (req as any).user?.id ?? 'anonymous';
    const tenantId = (req as any).tenant?.id ?? 'system';
    const correlationId =
      req.headers['x-correlation-id'] ?? `req_${Date.now()}_${Math.random().toString(36).slice(2)}`;
    (req as any).requestId = correlationId;

    const start = Date.now();
    return next.handle().pipe(
      tap(() => {
        const duration = Date.now() - start;
        this.logger.log(
          `${method} ${url} — ${duration}ms — user:${userId} — tenant:${tenantId} — corr:${correlationId}`,
        );
      }),
    );
  }
}
