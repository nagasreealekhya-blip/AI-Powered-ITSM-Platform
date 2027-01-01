import { MiddlewareConsumer, Module, NestModule, RequestMethod } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { PrismaModule } from './database/prisma.module';
import { AuditModule } from './audit/audit.module';
import { OutboxModule } from './outbox/outbox.module';
import { AuthModule } from './auth/auth.module';
import { UsersModule } from './users/users.module';
import { ResourcesModule } from './resources/resources.module';
import { IncidentsModule } from './incidents/incidents.module';
import { RequestsModule } from './requests/requests.module';
import { NotificationsModule } from './notifications/notifications.module';
import { SlaModule } from './sla/sla.module';
import { AiModule } from './ai/ai.module';
import { KnowledgeModule } from './knowledge/knowledge.module';
import { AnalyticsModule } from './analytics/analytics.module';
import { HealthModule } from './health/health.module';
import { JwtAuthGuard } from './common/jwt-auth.guard';
import { PermissionsGuard } from './common/permissions.guard';
import { RequestIdMiddleware } from './common/request-id.middleware';
import { env } from './config/env';

@Module({
  imports: [
    EventEmitterModule.forRoot(),
    // Global rate limit per IP/window (defaults: 300 / 60s; configurable for load tests).
    ThrottlerModule.forRoot([{ ttl: env.THROTTLE_TTL, limit: env.THROTTLE_LIMIT }]),
    PrismaModule,
    AuditModule,
    OutboxModule,
    AuthModule,
    UsersModule,
    ResourcesModule,
    IncidentsModule,
    RequestsModule,
    NotificationsModule,
    SlaModule,
    AiModule,
    KnowledgeModule,
    AnalyticsModule,
    HealthModule,
  ],
  providers: [
    // Execution order: rate-limit → authentication → authorization.
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: PermissionsGuard },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(RequestIdMiddleware).forRoutes({ path: '*', method: RequestMethod.ALL });
  }
}
