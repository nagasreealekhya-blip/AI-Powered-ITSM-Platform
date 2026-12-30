import 'dotenv/config';
import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  // --- Swagger (OpenAPI) setup ---
  const config = new DocumentBuilder()
    .setTitle('AI‑Powered IT Service Management API')
    .setDescription('NestJS backend for incident, CMDB and AI classification features')
    .setVersion('1.0')
    .addTag('incident')
    .addTag('cmdb')
    .addTag('auth')
    .addBearerAuth() // placeholder – enable JWT auth later
    .build();

  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('api-docs', app, document);
  // --------------------------------

  app.enableCors({ origin: true, methods: 'GET,POST,PUT,DELETE,PATCH' });
  await app.listen(3001);
  console.log('API running on http://localhost:3001');
  console.log('Swagger documentation available at http://localhost:3001/api-docs');
}
bootstrap().catch(err => console.error(err));
