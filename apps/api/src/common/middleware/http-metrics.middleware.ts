/**
 * HTTP Metrics Middleware — tracks request duration and status for Prometheus.
 */
import {
  Injectable,
  NestMiddleware,
  Logger,
} from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';
import { MetricsService } from '../services/metrics.service';

@Injectable()
export class HttpMetricsMiddleware implements NestMiddleware {
  private readonly logger = new Logger(HttpMetricsMiddleware.name);

  constructor(private readonly metricsService: MetricsService) {}

  use(req: Request, res: Response, next: NextFunction) {
    const start = Date.now();
    const route = req.route?.path ?? req.url;

    res.on('finish', () => {
      const duration = (Date.now() - start) / 1000;
      const status = res.statusCode;

      try {
        this.metricsService.recordHttpRequest(req.method, route, status, duration);
      } catch (error) {
        this.logger.warn(`Failed to record HTTP metrics: ${(error as Error).message}`);
      }
    });

    next();
  }
}