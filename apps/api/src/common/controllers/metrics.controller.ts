/**
 * Metrics Controller — Prometheus metrics endpoint.
 * Exposes /metrics for Prometheus scraping.
 */
import {
  Controller,
  Get,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { MetricsService } from '../services/metrics.service';

@Controller('metrics')
export class MetricsController {
  constructor(private readonly metricsService: MetricsService) {}

  @Get()
  @HttpCode(HttpStatus.OK)
  async getMetrics() {
    return this.metricsService.getMetrics();
  }
}