/**
 * Global exception filter — RFC 7807 Problem Details for HTTP APIs.
 * Never leaks stack traces to the client.
 */
import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Request, Response } from 'express';

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    const isHttp = exception instanceof HttpException;
    const status = isHttp ? exception.getStatus() : HttpStatus.INTERNAL_SERVER_ERROR;
    const message = isHttp
      ? (exception.getResponse() as string | Record<string, unknown>)
      : 'Internal server error';

    const errorResponse = {
      type: 'https://api.itsm.ai/problems/' + this.getErrorType(status),
      title: this.getErrorTitle(status),
      status,
      detail: isHttp ? (exception.getResponse() as string) : 'Internal server error',
      instance: request.url,
      traceId: (request as any).requestId ?? 'unknown',
      timestamp: new Date().toISOString(),
    };

    // Log full error server-side; client gets sanitized shape
    if (status >= 500) {
      this.logger.error(
        `Unhandled exception: ${(exception as Error)?.stack ?? exception}`,
        HttpExceptionFilter.name
      );
    } else {
      this.logger.warn(
        `${status} ${request.method} ${request.url} — ${JSON.stringify(message)}`,
        HttpExceptionFilter.name
      );
    }

    response.status(status).json(errorResponse);
  }

  private getErrorType(status: number): string {
    switch (status) {
      case 400:
        return 'validation-error';
      case 401:
        return 'unauthorized';
      case 403:
        return 'forbidden';
      case 404:
        return 'not-found';
      case 409:
        return 'conflict';
      case 422:
        return 'unprocessable';
      case 429:
        return 'rate-limited';
      default:
        return 'server-error';
    }
  }

  private getErrorTitle(status: number): string {
    switch (status) {
      case 400:
        return 'Bad Request';
      case 401:
        return 'Unauthorized';
      case 403:
        return 'Forbidden';
      case 404:
        return 'Not Found';
      case 409:
        return 'Conflict';
      case 422:
        return 'Unprocessable Entity';
      case 429:
        return 'Too Many Requests';
      default:
        return 'Internal Server Error';
    }
  }
}
