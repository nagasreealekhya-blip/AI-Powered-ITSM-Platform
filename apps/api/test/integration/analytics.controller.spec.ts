/**
 * Integration tests — Analytics Controller
 * Tests dashboard, agent performance, SLA compliance, trends, custom reports endpoints.
 */
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import * as request from 'supertest';
import { AppModule } from '../../src/app.module';

describe('Analytics Controller (Integration)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  describe('GET /analytics/dashboard', () => {
    it('should return 401 without authentication', async () => {
      await request(app.getHttpServer())
        .get('/api/v1/analytics/dashboard')
        .expect(401);
    });
  });

  describe('GET /analytics/agents/performance', () => {
    it('should return 401 without authentication', async () => {
      await request(app.getHttpServer())
        .get('/api/v1/analytics/agents/performance')
        .expect(401);
    });
  });

  describe('GET /analytics/sla/compliance', () => {
    it('should return 401 without authentication', async () => {
      await request(app.getHttpServer())
        .get('/api/v1/analytics/sla/compliance')
        .expect(401);
    });
  });

  describe('GET /analytics/tickets/trends', () => {
    it('should return 401 without authentication', async () => {
      await request(app.getHttpServer())
        .get('/api/v1/analytics/tickets/trends')
        .expect(401);
    });
  });

  describe('POST /analytics/reports', () => {
    it('should return 401 without authentication', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/analytics/reports')
        .send({
          name: 'Test Report',
          reportType: 'tickets',
          filters: {},
          format: 'csv',
          frequency: 'weekly',
          recipients: ['manager@corp.com'],
        })
        .expect(401);
    });
  });

  describe('GET /analytics/reports', () => {
    it('should return 401 without authentication', async () => {
      await request(app.getHttpServer())
        .get('/api/v1/analytics/reports')
        .expect(401);
    });
  });

  describe('POST /analytics/reports/scheduled/run', () => {
    it('should return 401 without authentication', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/analytics/reports/scheduled/run')
        .expect(401);
    });
  });
});
