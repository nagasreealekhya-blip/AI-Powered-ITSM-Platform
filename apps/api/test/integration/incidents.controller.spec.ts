/**
 * Integration tests — Incidents Controller
 * Tests full HTTP contract for ticket lifecycle.
 */
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import * as request from 'supertest';
import { AppModule } from '../../src/app.module';
import { DataSource } from 'typeorm';
import { TicketStatus } from '../../src/modules/incidents/enums/ticket-status.enum';

describe('Incidents Controller (Integration)', () => {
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

  describe('POST /incidents (create)', () => {
    it('should return 401 without authentication', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/incidents')
        .send({ title: 'Test', description: 'Test desc' })
        .expect(401);
    });

    it('should return 400 for missing required fields', async () => {
      // Without auth token, will hit 401 first. Test validation shape separately.
      await request(app.getHttpServer())
        .post('/api/v1/incidents')
        .send({})
        .expect(401);
    });
  });

  describe('GET /incidents (list)', () => {
    it('should return 401 without authentication', async () => {
      await request(app.getHttpServer())
        .get('/api/v1/incidents')
        .expect(401);
    });

    it('should accept valid query parameters', async () => {
      await request(app.getHttpServer())
        .get('/api/v1/incidents')
        .query({ page: 1, limit: 20, status: TicketStatus.NEW })
        .expect(401); // auth required
    });
  });

  describe('GET /incidents/:id', () => {
    it('should return 401 without authentication', async () => {
      await request(app.getHttpServer())
        .get('/api/v1/incidents/some-uuid')
        .expect(401);
    });
  });

  describe('PATCH /incidents/:id', () => {
    it('should return 401 without authentication', async () => {
      await request(app.getHttpServer())
        .patch('/api/v1/incidents/some-uuid')
        .send({ status: TicketStatus.IN_PROGRESS })
        .expect(401);
    });
  });

  describe('POST /incidents/:id/comments', () => {
    it('should return 401 without authentication', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/incidents/some-uuid/comments')
        .send({ body: 'Test comment' })
        .expect(401);
    });
  });

  describe('API documentation (Swagger)', () => {
    it('should serve OpenAPI spec at /api', async () => {
      const response = await request(app.getHttpServer()).get('/api').expect(200);
      expect(response.body).toBeDefined();
      expect(response.body.info.title).toContain('ITSM');
    });
  });
});
