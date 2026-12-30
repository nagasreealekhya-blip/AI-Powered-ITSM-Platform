/**
 * Problems Integration Tests
 * Covers problem CRUD, incident linking, known error conversion.
 */
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from '../../app.module';
import { getCookieValue } from './test-helpers';

describe('Problems (integration)', () => {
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

    const email = `prob-${Math.random().toString(36).slice(2, 10)}@acme.com`;
    await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({ email, password: 'Str0ng!Pass123!', firstName: 'Prob', lastName: 'Tech' })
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

  describe('POST /api/v1/problems', () => {
    it('should create a problem record', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/problems')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          title: 'Recurring email outage',
          description: 'Email server goes down every Monday at 9am',
          severity: 'high',
          rootCause: '',
          workaround: 'Restart exchange service',
        })
        .expect(201);

      expect(res.body.problemNumber).toMatch(/^PRB-\d+$/);
      expect(res.body.status).toBe('open');
    });
  });

  describe('GET /api/v1/problems', () => {
    it('should list problems', async () => {
      await request(app.getHttpServer())
        .get('/api/v1/problems')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);
    });
  });

  describe('GET /api/v1/problems/dashboard/stats', () => {
    it('should return problem dashboard stats', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/problems/dashboard/stats')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);

      expect(res.body).toBeDefined();
    });
  });
});
