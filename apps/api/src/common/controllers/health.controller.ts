/**
 * Health endpoints — /health/live, /health/ready, /health
 * Used by load balancers and Kubernetes probes.
 */
import {
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
} from '@nestjs/common';
import {
  HealthCheckService,
  HealthCheck,
  TypeOrmHealthIndicator,
} from '@nestjs/terminus';

@Controller('health')
export class HealthController {
  constructor(
    private health: HealthCheckService,
    private db: TypeOrmHealthIndicator,
  ) {}

  @Get('live')
  @HttpCode(HttpStatus.OK)
  @HealthCheck()
  live() {
    return this.health.check([]);
  }

  @Get('ready')
  @HttpCode(HttpStatus.OK)
  @HealthCheck()
  ready() {
    return this.health.check([
      async () => this.db.pingCheck('database', { timeout: 1500 }),
    ]);
  }

  @Get()
  @HttpCode(HttpStatus.OK)
  @HealthCheck()
  all() {
    return this.health.check([
      async () => this.db.pingCheck('database', { timeout: 1500 }),
    ]);
  }
}
