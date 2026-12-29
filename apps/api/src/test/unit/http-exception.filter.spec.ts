/**
 * HttpExceptionFilter Unit Tests
 * Covers RFC 7807 error responses for HTTP and non-HTTP exceptions.
 */
import { HttpExceptionFilter } from '../../common/filters/http-exception.filter';
import { ArgumentsHost } from '@nestjs/common';
import { HttpException, HttpStatus } from '@nestjs/common';

describe('HttpExceptionFilter', () => {
  let filter: HttpExceptionFilter;
  let mockResponse: any;
  let mockRequest: any;
  let mockHost: ArgumentsHost;

  beforeEach(() => {
    filter = new HttpExceptionFilter();
    mockResponse = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn(),
    };
    mockRequest = {
      method: 'GET',
      url: '/test',
      requestId: 'req-123',
    };
    mockHost = {
      switchToHttp: jest.fn().mockReturnValue({
        getResponse: () => mockResponse,
        getRequest: () => mockRequest,
      }),
    } as any;
  });

  describe('catch', () => {
    it('should handle HttpException with 404 status', () => {
      const exception = new HttpException('Not found', HttpStatus.NOT_FOUND);
      filter.catch(exception, mockHost);
      expect(mockResponse.status).toHaveBeenCalledWith(404);
      expect(mockResponse.json).toHaveBeenCalledWith(
        expect.objectContaining({
          status: 404,
          title: 'Not Found',
          instance: '/test',
        }),
      );
    });

    it('should handle HttpException with 400 status', () => {
      const exception = new HttpException('Bad request', HttpStatus.BAD_REQUEST);
      filter.catch(exception, mockHost);
      expect(mockResponse.status).toHaveBeenCalledWith(400);
      expect(mockResponse.json).toHaveBeenCalledWith(
        expect.objectContaining({
          status: 400,
          title: 'Bad Request',
        }),
      );
    });

    it('should handle non-HTTP exception as 500', () => {
      const exception = new Error('Something broke');
      filter.catch(exception, mockHost);
      expect(mockResponse.status).toHaveBeenCalledWith(500);
      expect(mockResponse.json).toHaveBeenCalledWith(
        expect.objectContaining({
          status: 500,
          title: 'Internal Server Error',
        }),
      );
    });

    it('should handle exception with no stack', () => {
      const exception = 'string error';
      filter.catch(exception, mockHost);
      expect(mockResponse.status).toHaveBeenCalledWith(500);
    });

    it('should use requestId when available', () => {
      const exception = new HttpException('err', 400);
      filter.catch(exception, mockHost);
      const jsonArg = mockResponse.json.mock.calls[0][0];
      expect(jsonArg.traceId).toBe('req-123');
    });

    it('should use unknown when no requestId', () => {
      mockRequest.requestId = undefined;
      const exception = new HttpException('err', 400);
      filter.catch(exception, mockHost);
      const jsonArg = mockResponse.json.mock.calls[0][0];
      expect(jsonArg.traceId).toBe('unknown');
    });
  });

  describe('getErrorType', () => {
    it('should return correct type for each status', () => {
      // @ts-ignore - accessing private method
      expect(filter.getErrorType(400)).toBe('validation-error');
      // @ts-ignore
      expect(filter.getErrorType(401)).toBe('unauthorized');
      // @ts-ignore
      expect(filter.getErrorType(403)).toBe('forbidden');
      // @ts-ignore
      expect(filter.getErrorType(404)).toBe('not-found');
      // @ts-ignore
      expect(filter.getErrorType(409)).toBe('conflict');
      // @ts-ignore
      expect(filter.getErrorType(422)).toBe('unprocessable');
      // @ts-ignore
      expect(filter.getErrorType(429)).toBe('rate-limited');
      // @ts-ignore
      expect(filter.getErrorType(500)).toBe('server-error');
    });
  });

  describe('getErrorTitle', () => {
    it('should return correct title for each status', () => {
      // @ts-ignore
      expect(filter.getErrorTitle(400)).toBe('Bad Request');
      // @ts-ignore
      expect(filter.getErrorTitle(401)).toBe('Unauthorized');
      // @ts-ignore
      expect(filter.getErrorTitle(403)).toBe('Forbidden');
      // @ts-ignore
      expect(filter.getErrorTitle(404)).toBe('Not Found');
      // @ts-ignore
      expect(filter.getErrorTitle(500)).toBe('Internal Server Error');
    });
  });
});
