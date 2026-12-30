/**
 * Metrics Controller Unit Tests
 * Covers /metrics endpoint.
 */
import { MetricsController } from '../../common/controllers/metrics.controller';

describe('MetricsController', () => {
  let controller: MetricsController;
  let mockMetricsService: any;

  beforeEach(() => {
    mockMetricsService = {
      getMetrics: jest
        .fn()
        .mockResolvedValue('# HELP test test metric\n# TYPE test counter\ntest 1'),
    };

    controller = new MetricsController(mockMetricsService);
  });

  describe('getMetrics', () => {
    it('should return metrics from metrics service', async () => {
      const result = await controller.getMetrics();
      expect(mockMetricsService.getMetrics).toHaveBeenCalled();
      expect(result).toContain('# HELP test');
    });
  });
});
