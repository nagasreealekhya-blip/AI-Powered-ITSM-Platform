/**
 * Integration tests — Changes Controller
 * Tests change CRUD, approval workflow, calendar, dashboard endpoints.
 */
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import * as request from 'supertest';
import { AppModule } from '../../src/app.module';

describe('Changes Controller (Integration)', () => {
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

  describe('POST /changes', () => {
    it('should return 401 without authentication', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/changes')
        .send({
          title: 'Test Change',
          description: 'Test description',
          type: 'normal',
          risk: 'medium',
          impact: 'medium',
          rollbackPlan: 'Rollback plan',
          plannedStart: '2026-12-28T02:00:00Z',
          plannedEnd: '2026-12-28T04:00:00Z',
        })
        .expect(401);
    });
  });

  describe('GET /changes', () => {
    it('should return 401 without authentication', async () => {
      await request(app.getHttpServer())
        .get('/api/v1/changes')
        .expect(401);
    });
  });

  describe('GET /changes/dashboard/stats', () => {
    it('should return 401 without authentication', async () => {
      await request(app.getHttpServer())
        .get('/api/v1/changes/dashboard/stats')
        .expect(401);
    });
  });

  describe('POST /changes/:id/approve', () => {
    it('should return 401 without authentication', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/changes/some-uuid/approve')
        .send({ decision: 'approved' })
        .expect(401);
    });
  });

  describe('GET /changes/calendar', () => {
    it('should return 401 without authentication', async () => {
      await request(app.getHttpServer())
        .get('/api/v1/changes/calendar')
        .expect(401);
    });
  });
});
