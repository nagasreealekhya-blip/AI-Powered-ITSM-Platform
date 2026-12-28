/**
 * AI-Powered ITSM Platform — NestJS Backend Entry Point
 * Enterprise-grade API with modular architecture, security guards, OpenAPI docs, and OpenTelemetry tracing.
 */

import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { ValidationPipe } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { HttpExceptionFilter } from './common/filters/http-exception.filter';
import { LoggingInterceptor } from './common/interceptors/logging.interceptor';
import { TransformInterceptor } from './common/interceptors/transform.interceptor';
import { multerConfig } from './common/config/multer.config';
import { MetricsService } from './common/services/metrics.service';
import { HttpMetricsMiddleware } from './common/middleware/http-metrics.middleware';

// OpenTelemetry tracing setup
function initTracing() {
  if (process.env.NODE_ENV === 'development') {
    return; // Skip auto-instrumentation in dev to avoid conflicts with --watch
  }
  try {
    const { NodeSDK } = require('@opentelemetry/sdk-node');
    const { getNodeAutoInstrumentations } = require('@opentelemetry/auto-instrumentations-node');
    const { OTLPTraceExporter } = require('@opentelemetry/exporter-trace-otlp-http');
    const { Resource } = require('@opentelemetry/resources');
    const { SemanticResourceAttributes } = require('@opentelemetry/semantic-conventions');

    const traceExporter = new OTLPTraceExporter({
      url: process.env.OTEL_EXPORTER_OTLP_ENDPOINT ?? 'http://localhost:4318/v1/traces',
    });

    const sdk = new NodeSDK({
      resource: new Resource({
        [SemanticResourceAttributes.SERVICE_NAME]: 'itsm-api',
        [SemanticResourceAttributes.SERVICE_VERSION]: '1.0.0',
        [SemanticResourceAttributes.DEPLOYMENT_ENVIRONMENT]: process.env.NODE_ENV ?? 'development',
      }),
      traceExporter,
      instrumentations: [getNodeAutoInstrumentations()],
    });

    sdk.start();
    console.log('📡 OpenTelemetry tracing initialized');
  } catch (error) {
    console.warn('OpenTelemetry tracing not available:', (error as Error).message);
  }
}

initTracing();

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    logger: ['log', 'error', 'warn', 'debug', 'verbose'],
  });

  // Register HTTP metrics middleware
  const metricsService = app.get(MetricsService);
  const httpMetricsMiddleware = new HttpMetricsMiddleware(metricsService);
  app.use((req, res, next) => httpMetricsMiddleware.use(req, res, next));

  // Multer for file uploads (ticket attachments)
  app.use(multerConfig.multer.single('file'));

  // Global prefix
  app.setGlobalPrefix('api/v1');

  // CORS — restricted to trusted origins
  app.enableCors({
    origin: process.env.CORS_ORIGINS?.split(',') || ['http://localhost:5173'],
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
  });

  // Global validation pipe — strips unknown properties, auto-transforms
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: true },
    }),
  );

  // Global exception filter — RFC 7807 Problem Details
  app.useGlobalFilters(new HttpExceptionFilter());

  // Global interceptors — logging + response transformation
  app.useGlobalInterceptors(new LoggingInterceptor(), new TransformInterceptor());

  // Swagger / OpenAPI documentation
  const config = new DocumentBuilder()
    .setTitle('AI-Powered ITSM Platform API')
    .setDescription(
      'Enterprise IT Service Management & Incident Resolution Platform. ' +
        'REST API for incident, problem, change, SLA, knowledge base, and AI capabilities.',
    )
    .setVersion('1.0.0')
    .addBearerAuth(
      {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        name: 'Authorization',
        in: 'header',
      },
      'access-token',
    )
    .addTag('auth', 'Authentication & authorization')
    .addTag('incidents', 'Incident management')
    .addTag('problems', 'Problem management & root cause analysis')
    .addTag('changes', 'Change management & approvals')
    .addTag('sla', 'SLA policies, breach tracking, escalation')
    .addTag('catalog', 'Service catalog & service requests')
    .addTag('kb', 'Knowledge base')
    .addTag('analytics', 'Dashboards & reporting')
    .addTag('ai', 'AI triage, prediction, chatbot')
    .build();
  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('api', app, document, {
    swaggerOptions: { persistAuthorization: true },
  });

  const port = parseInt(process.env.PORT ?? '3000', 10);
  await app.listen(port);
  console.log(`🚀 ITSM API running on http://localhost:${port}/api/v1`);
  console.log(`📚 Swagger UI available at http://localhost:${port}/api`);
}

bootstrap();
