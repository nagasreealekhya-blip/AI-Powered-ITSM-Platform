/**
 * SLA Integration Tests
 * Covers SLA policy CRUD, breach detection, metrics.
 */
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from '../../app.module';
import { getCookieValue } from './test-helpers';

describe('SLA (integration)', () => {
  let app: INestApplication;
  let authToken: string;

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
      })
    );
    await app.init();

    const email = `sla-${Math.random().toString(36).slice(2, 10)}@acme.com`;
    await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({ email, password: 'Str0ng!Pass123!', firstName: 'SLA', lastName: 'Admin' })
      .expect(201);

    const loginRes = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email, password: 'Str0ng!Pass123!' })
      .expect(200);

    authToken = getCookieValue(loginRes.headers['set-cookie'], 'access_token');
  });

  afterAll(async () => {
    await app.close();
  });

  describe('POST /api/v1/sla/policies', () => {
    it('should create an SLA policy (admin/manager)', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/sla/policies')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          name: 'Test SLA Policy',
          priorityId: '00000000-0000-0000-0000-000000000000',
          categoryId: null,
          responseMinutes: 60,
          resolutionMinutes: 480,
          businessHoursOnly: true,
          escalationMinutes: 30,
        })
        .expect(201);

      expect(res.body.name).toBe('Test SLA Policy');
      expect(res.body.responseMinutes).toBe(60);
    });
  });

  describe('GET /api/v1/sla/policies', () => {
    it('should list SLA policies', async () => {
      await request(app.getHttpServer())
        .get('/api/v1/sla/policies')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);
    });
  });

  describe('GET /api/v1/sla/metrics', () => {
    it('should return SLA metrics', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/sla/metrics')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);

      expect(res.body).toHaveProperty('overallCompliancePercent');
      expect(res.body).toHaveProperty('totalTickets');
      expect(res.body).toHaveProperty('breachedTickets');
    });
  });

  describe('POST /api/v1/sla/breaches/detect', () => {
    it('should run breach detection', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/sla/breaches/detect')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);

      expect(Array.isArray(res.body)).toBe(true);
    });
  });
});
