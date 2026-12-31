import 'dotenv/config';
import 'reflect-metadata';
import { Logger, RequestMethod, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { AllExceptionsFilter } from './common/all-exceptions.filter';
import { corsOrigins, env } from './config/env';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule, { cors: false });

  // Security headers. CSP is relaxed for the API because Swagger UI uses inline styles/scripts.
  app.use(helmet({ contentSecurityPolicy: false }));
  // Correct client IP behind Nginx / Vite proxy (needed for rate limiting).
  app.getHttpAdapter().getInstance().set('trust proxy', 1);

  app.setGlobalPrefix(env.API_PREFIX, {
    exclude: [{ path: 'health', method: RequestMethod.GET }],
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      transformOptions: { enableImplicitConversion: true },
    }),
  );
  app.useGlobalFilters(new AllExceptionsFilter());
  app.enableCors({
    origin: corsOrigins.length ? corsOrigins : true,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  });
  app.enableShutdownHooks();

  const swaggerConfig = new DocumentBuilder()
    .setTitle('ResolveIQ API')
    .setDescription('AI-Powered IT Service Management & Incident Resolution Platform — REST API')
    .setVersion('1.0.0')
    .addBearerAuth()
    .addTag('health')
    .addTag('auth')
    .addTag('users')
    .addTag('incidents')
    .addTag('ai')
    .addTag('resources')
    .addTag('analytics')
    .addTag('notifications')
    .build();
  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('api/docs', app, document, {
    swaggerOptions: { persistAuthorization: true },
  });

  await app.listen(env.PORT, '0.0.0.0');
  const logger = new Logger('Bootstrap');
  logger.log(`ResolveIQ API ready at http://localhost:${env.PORT}/${env.API_PREFIX}`);
  logger.log(`Health check:  http://localhost:${env.PORT}/health`);
  logger.log(`Swagger docs:  http://localhost:${env.PORT}/api/docs`);
}

bootstrap().catch((err) => {
  // eslint-disable-next-line no-console
  console.error('Fatal bootstrap error:', err);
  process.exit(1);
});
