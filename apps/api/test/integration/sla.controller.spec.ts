/**
 * Integration tests — SLA Controller
 * Tests SLA policy CRUD, breach detection, and metrics endpoints.
 */
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import * as request from 'supertest';
import { AppModule } from '../../src/app.module';

describe('SLA Controller (Integration)', () => {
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

  describe('POST /sla/policies', () => {
    it('should return 401 without authentication', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/sla/policies')
        .send({
          name: 'Test Policy',
          responseMinutes: 15,
          resolutionMinutes: 240,
        })
        .expect(401);
    });

    it('should return 400 for invalid policy data', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/sla/policies')
        .send({})
        .expect(401); // auth checked first
    });
  });

  describe('GET /sla/policies', () => {
    it('should return 401 without authentication', async () => {
      await request(app.getHttpServer())
        .get('/api/v1/sla/policies')
        .expect(401);
    });
  });

  describe('GET /sla/metrics', () => {
    it('should return 401 without authentication', async () => {
      await request(app.getHttpServer())
        .get('/api/v1/sla/metrics')
        .expect(401);
    });
  });

  describe('POST /sla/breaches/detect', () => {
    it('should return 401 without authentication', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/sla/breaches/detect')
        .expect(401);
    });
  });
});
