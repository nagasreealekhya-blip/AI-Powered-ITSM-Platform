import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { Request, Response } from 'express';
import { isProd } from '../config/env';

/** Normalizes every error into the stable API error contract. */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger('Exception');

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request & { requestId?: string }>();

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let message: string | string[] = 'Internal server error';
    let code: string | undefined;

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const res = exception.getResponse();
      if (typeof res === 'string') {
        message = res;
      } else if (res && typeof res === 'object') {
        const r = res as Record<string, unknown>;
        message = (r.message as string | string[]) ?? exception.message;
        code = r.error as string | undefined;
      }
    } else if (exception instanceof Prisma.PrismaClientKnownRequestError) {
      status = HttpStatus.BAD_REQUEST;
      code = exception.code;
      if (exception.code === 'P2002') {
        message = `A record with the same ${(exception.meta?.target as string[])?.join(', ') ?? 'value'} already exists`;
        status = HttpStatus.CONFLICT;
      } else if (exception.code === 'P2025') {
        message = 'Record not found';
        status = HttpStatus.NOT_FOUND;
      } else {
        message = exception.message;
      }
    } else if (exception instanceof Error) {
      message = exception.message;
    }

    if (status >= 500) {
      this.logger.error(
        `${request.method} ${request.url} -> ${status}: ${
          exception instanceof Error ? exception.stack : String(exception)
        }`,
      );
    }

    // Never return raw internal messages (Prisma/stack details) for 5xx in
    // production; the full detail is already written to the server log.
    const safeMessage = status >= 500 && isProd ? 'Internal server error' : message;

    response.status(status).json({
      statusCode: status,
      error: code ?? HttpStatus[status] ?? 'Error',
      message: safeMessage,
      code,
      requestId: request.requestId,
      timestamp: new Date().toISOString(),
      path: request.url,
    });
  }
}
