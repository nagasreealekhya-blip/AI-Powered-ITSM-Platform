import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TerminusModule } from '@nestjs/terminus';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { AuthModule } from './modules/auth/auth.module';
import { IncidentsModule } from './modules/incidents/incidents.module';
import { AiClientModule } from './modules/ai-client/ai-client.module';
import { SLAModule } from './modules/sla/sla.module';
import { ProblemsModule } from './modules/problems/problems.module';
import { ChangesModule } from './modules/changes/changes.module';
import { CatalogModule } from './modules/catalog/catalog.module';
import { KBModule } from './modules/kb/kb.module';
import { AnalyticsModule } from './modules/analytics/analytics.module';
import { NotificationsModule } from './modules/notifications/notifications.module';
import { EventModule } from './modules/events/event.module';
import { AuditInterceptor } from './common/interceptors/audit.interceptor';
import { configuration } from './config/configuration';
import { validationSchema } from './config/validation';
import { HealthController } from './common/controllers/health.controller';
import { MetricsController } from './common/controllers/metrics.controller';
import { CsrfMiddleware } from './common/middleware/csrf.middleware';
import { MfaRequiredGuard } from './common/guards/mfa-required.guard';
import { TenantContextMiddleware } from './common/middleware/tenant-context.middleware';
import { TenantRlsMiddleware } from './common/middleware/tenant-rls.middleware';

@Module({
  imports: [
    // Configuration — one validated env contract for all entry points
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: [`.env.${process.env.NODE_ENV ?? 'development'}`, '.env'],
      load: [configuration],
      validationSchema: validationSchema as any,
      validationOptions: { allowUnknown: true, abortEarly: false } as any,
      expandVariables: true,
    }),

    // Database — PostgreSQL via TypeORM
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        type: 'postgres',
        host: config.get('database.host'),
        port: config.get('database.port'),
        username: config.get('database.user'),
        password: config.get('database.password'),
        database: config.get('database.name'),
        entities: [__dirname + '/**/*.entity{.ts,.js}'],
        migrations: [__dirname + '/database/migrations/*{.ts,.js}'],
        synchronize: false, // migrations only in production
        logging: config.get('nodeEnv') === 'development',
        ssl: config.get('database.ssl') === 'true',
      }),
    }),

    // Rate limiting — per-IP + per-user (enforced globally via APP_GUARD)
    ThrottlerModule.forRoot({
      throttlers: [{ ttl: 60, limit: 100 }],
    }),

    // Health checks
    TerminusModule,

    // Event bus (RabbitMQ) — global
    EventModule,

    // Feature modules
    AuthModule,
    IncidentsModule,
    AiClientModule,
    SLAModule,
    ProblemsModule,
    ChangesModule,
    CatalogModule,
    KBModule,
    AnalyticsModule,
    NotificationsModule,
  ],
  controllers: [HealthController, MetricsController],
  providers: [
    {
      provide: APP_INTERCEPTOR,
      useClass: AuditInterceptor,
    },
    // Global rate-limiting guard — enforces ThrottlerModule limits on every route.
    // Auth controllers can override with stricter limits via @Throttle() decorator.
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
    // MFA enforcement for privileged roles (admin, manager).
    // Exempts auth and health endpoints internally.
    {
      provide: APP_GUARD,
      useClass: MfaRequiredGuard,
    },
    // Tenant RLS middleware — sets app.current_tenant_id for each request
    // (defense-in-depth with application-level tenant filtering).
    TenantRlsMiddleware,
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    // 1. Tenant context — extracts tenantId from authenticated user
    consumer.apply(TenantContextMiddleware).forRoutes('*');
    // 2. Tenant RLS — sets app.current_tenant_id DB session variable
    consumer.apply(TenantRlsMiddleware).forRoutes('*');
    // 3. CSRF protection — double-submit cookie for cookie-auth mutations
    consumer.apply(CsrfMiddleware).forRoutes('*');
  }
}
