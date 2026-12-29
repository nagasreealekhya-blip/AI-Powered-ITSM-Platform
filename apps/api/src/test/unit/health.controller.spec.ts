/**
 * Health Controller Unit Tests
 * Covers /health/live, /health/ready, /health endpoints.
 */
import { HealthController } from '../../common/controllers/health.controller';
import { HttpStatus } from '@nestjs/common';

describe('HealthController', () => {
  let controller: HealthController;
  let mockHealthCheckService: any;
  let mockDbIndicator: any;

  beforeEach(() => {
    mockHealthCheckService = {
      check: jest.fn().mockResolvedValue({ status: 'up' }),
    };
    mockDbIndicator = {
      pingCheck: jest.fn().mockResolvedValue({ status: 'up' }),
    };

    controller = new HealthController(mockHealthCheckService, mockDbIndicator);
  });

  describe('live', () => {
    it('should return health check result', async () => {
      const result = await controller.live();
      expect(mockHealthCheckService.check).toHaveBeenCalledWith([]);
      expect(result).toEqual({ status: 'up' });
    });
  });

  describe('ready', () => {
    it('should return health check result with db ping', async () => {
      const result = await controller.ready();
      expect(mockHealthCheckService.check).toHaveBeenCalled();
      expect(result).toEqual({ status: 'up' });
    });
  });

  describe('all', () => {
    it('should return all health checks', async () => {
      const result = await controller.all();
      expect(mockHealthCheckService.check).toHaveBeenCalled();
      expect(result).toEqual({ status: 'up' });
    });
  });
});
