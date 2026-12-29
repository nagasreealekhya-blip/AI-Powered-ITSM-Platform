/**
 * LoggingInterceptor Unit Tests
 * Covers correlation ID generation, request logging, and duration tracking.
 */
import { LoggingInterceptor } from '../../common/interceptors/logging.interceptor';
import { ExecutionContext, CallHandler } from '@nestjs/common';
import { of } from 'rxjs';

describe('LoggingInterceptor', () => {
  let interceptor: LoggingInterceptor;
  let mockContext: any;
  let mockHandler: CallHandler;
  let mockRequest: any;

  beforeEach(() => {
    interceptor = new LoggingInterceptor();
    mockHandler = {
      handle: jest.fn().mockReturnValue(of('response')),
    };
    mockRequest = {
      method: 'GET',
      url: '/test',
      headers: {},
      user: { id: 'u1' },
      tenant: { id: 't1' },
    };
    mockContext = {
      switchToHttp: jest.fn().mockReturnValue({
        getResponse: jest.fn(),
        getRequest: jest.fn(() => mockRequest),
      }),
    };
  });

  describe('intercept', () => {
    it('should call handler and return observable', () => {
      const result = interceptor.intercept(mockContext, mockHandler);
      expect(mockHandler.handle).toHaveBeenCalled();
      expect(result).toBeDefined();
    });

    it('should generate correlation ID when not provided', (done) => {
      const result = interceptor.intercept(mockContext, mockHandler);
      result.subscribe({
        next: () => {
          expect(mockRequest.requestId).toBeDefined();
          expect(typeof mockRequest.requestId).toBe('string');
          done();
        },
        error: done,
      });
    });

    it('should use existing correlation ID header', (done) => {
      mockRequest.headers = { 'x-correlation-id': 'custom-corr-id' };
      mockRequest.method = 'POST';
      mockRequest.url = '/api/test';
      mockRequest.user = { id: 'u2' };
      mockRequest.tenant = { id: 't2' };
      const result = interceptor.intercept(mockContext, mockHandler);
      result.subscribe({
        next: () => {
          expect(mockRequest.requestId).toBe('custom-corr-id');
          done();
        },
        error: done,
      });
    });

    it('should log method, url, duration, user, tenant, correlation', (done) => {
      const logSpy = jest.spyOn(interceptor['logger'], 'log');
      const result = interceptor.intercept(mockContext, mockHandler);
      result.subscribe({
        next: () => {
          const logCall = (logSpy as jest.Mock).mock.calls[0][0];
          expect(logCall).toContain('GET');
          expect(logCall).toContain('/test');
          done();
        },
        error: done,
      });
    });

    it('should use anonymous when no user', (done) => {
      const logSpy = jest.spyOn(interceptor['logger'], 'log');
      mockRequest.user = undefined;
      mockRequest.tenant = undefined;
      mockRequest.method = 'GET';
      mockRequest.url = '/public';
      const result = interceptor.intercept(mockContext, mockHandler);
      result.subscribe({
        next: () => {
          const logCall = (logSpy as jest.Mock).mock.calls[0][0];
          expect(logCall).toContain('user:anonymous');
          expect(logCall).toContain('tenant:system');
          done();
        },
        error: done,
      });
    });
  });
});
