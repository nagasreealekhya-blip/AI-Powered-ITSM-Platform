/**
 * Changes Integration Tests
 * Covers change request CRUD, approval workflow.
 */
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from '../../app.module';
import { getCookieValue } from './test-helpers';

describe('Changes (integration)', () => {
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

    const email = `chg-${Math.random().toString(36).slice(2, 10)}@acme.com`;
    await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({ email, password: 'Str0ng!Pass123!', firstName: 'Change', lastName: 'Tech' })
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

  describe('POST /api/v1/changes', () => {
    it('should create a change request', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/changes')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          title: 'Upgrade Exchange server',
          description: 'Upgrade Exchange 2016 to 2019',
          type: 'normal',
          risk: 'medium',
          impact: 'medium',
          rollbackPlan: 'Restore from backup',
          plannedStart: '2026-12-30T02:00:00Z',
          plannedEnd: '2026-12-30T06:00:00Z',
        })
        .expect(201);

      expect(res.body.changeNumber).toMatch(/^CHG-\d+$/);
      expect(res.body.status).toBe('draft');
    });
  });

  describe('GET /api/v1/changes', () => {
    it('should list change requests', async () => {
      await request(app.getHttpServer())
        .get('/api/v1/changes')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);
    });
  });

  describe('POST /api/v1/changes/:id/submit', () => {
    it('should submit a change request for approval', async () => {
      const createRes = await request(app.getHttpServer())
        .post('/api/v1/changes')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          title: 'Submit test change',
          description: 'x',
          type: 'standard',
          risk: 'low',
          impact: 'low',
          rollbackPlan: 'Revert',
          plannedStart: '2026-12-30T02:00:00Z',
          plannedEnd: '2026-12-30T04:00:00Z',
        })
        .expect(201);

      const res = await request(app.getHttpServer())
        .post(`/api/v1/changes/${createRes.body.id}/submit`)
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);

      expect(res.body.success).toBe(true);
    });
  });
});
