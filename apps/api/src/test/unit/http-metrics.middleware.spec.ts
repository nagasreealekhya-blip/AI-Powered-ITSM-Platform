/**
 * HttpMetricsMiddleware Unit Tests
 * Covers HTTP request duration and status recording for Prometheus.
 */
import { HttpMetricsMiddleware } from '../../common/middleware/http-metrics.middleware';
import { MetricsService } from '../../common/services/metrics.service';

describe('HttpMetricsMiddleware', () => {
  let middleware: HttpMetricsMiddleware;
  let mockMetricsService: any;
  let mockReq: any;
  let mockRes: any;
  let mockNext: jest.Mock;

  beforeEach(() => {
    mockMetricsService = {
      recordHttpRequest: jest.fn(),
    };
    middleware = new HttpMetricsMiddleware(mockMetricsService);
    mockReq = {
      method: 'GET',
      route: { path: '/api/test' },
      url: '/api/test',
    };
    mockRes = {
      on: jest.fn((event, callback) => {
        if (event === 'finish') {
          mockRes.statusCode = 200;
          setTimeout(callback, 10);
        }
      }),
      statusCode: 200,
    };
    mockNext = jest.fn();
  });

  describe('use', () => {
    it('should call next and record metrics on finish', (done) => {
      middleware.use(mockReq, mockRes, mockNext);
      expect(mockNext).toHaveBeenCalled();
      setTimeout(() => {
        expect(mockMetricsService.recordHttpRequest).toHaveBeenCalledWith(
          'GET',
          '/api/test',
          200,
          expect.any(Number),
        );
        done();
      }, 50);
    });

    it('should use req.url when route.path is undefined', (done) => {
      mockReq.route = undefined;
      middleware.use(mockReq, mockRes, mockNext);
      setTimeout(() => {
        expect(mockMetricsService.recordHttpRequest).toHaveBeenCalledWith(
          'GET',
          '/api/test',
          200,
          expect.any(Number),
        );
        done();
      }, 50);
    });

    it('should handle metrics recording errors gracefully', (done) => {
      mockMetricsService.recordHttpRequest = jest.fn().mockImplementation(() => {
        throw new Error('metrics fail');
      });
      middleware.use(mockReq, mockRes, mockNext);
      setTimeout(() => {
        expect(mockNext).toHaveBeenCalled();
        done();
      }, 50);
    });
  });
});
