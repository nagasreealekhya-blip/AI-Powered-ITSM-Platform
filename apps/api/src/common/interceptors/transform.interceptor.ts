/**
 * Response transform interceptor — wraps all responses in { data, meta } shape.
 */
import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';

export interface ResponseDto<T> {
  data: T;
  meta: {
    timestamp: string;
    requestId: string;
    version: string;
  };
}

@Injectable()
export class TransformInterceptor<T>
  implements NestInterceptor<T, ResponseDto<T>>
{
  intercept(context: ExecutionContext, next: CallHandler): Observable<ResponseDto<T>> {
    const req = context.switchToHttp().getRequest();
    const requestId = (req as any).requestId ?? 'unknown';

    return next.handle().pipe(
      map((data) => ({
        data,
        meta: {
          timestamp: new Date().toISOString(),
          requestId,
          version: '1.0.0',
        },
      })),
    );
  }
}
