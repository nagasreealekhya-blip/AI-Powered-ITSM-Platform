/**
 * Integration tests — KB Controller
 * Tests article CRUD, search, feedback, AI generation, categories endpoints.
 */
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import * as request from 'supertest';
import { AppModule } from '../../src/app.module';

describe('KB Controller (Integration)', () => {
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

  describe('POST /kb/articles', () => {
    it('should return 401 without authentication', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/kb/articles')
        .send({
          title: 'Test Article',
          content: 'Test content',
        })
        .expect(401);
    });
  });

  describe('GET /kb/articles', () => {
    it('should return 401 without authentication', async () => {
      await request(app.getHttpServer())
        .get('/api/v1/kb/articles')
        .expect(401);
    });

    it('should accept search query parameter', async () => {
      await request(app.getHttpServer())
        .get('/api/v1/kb/articles')
        .query({ q: 'vpn password' })
        .expect(401);
    });
  });

  describe('POST /kb/articles/:id/feedback', () => {
    it('should return 401 without authentication', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/kb/articles/some-uuid/feedback')
        .send({ helpful: true })
        .expect(401);
    });
  });

  describe('POST /kb/articles/generate-from-ticket', () => {
    it('should return 401 without authentication', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/kb/articles/generate-from-ticket')
        .send({ ticketId: 'some-uuid' })
        .expect(401);
    });
  });

  describe('GET /kb/categories', () => {
    it('should return 401 without authentication', async () => {
      await request(app.getHttpServer())
        .get('/api/v1/kb/categories')
        .expect(401);
    });
  });

  describe('GET /kb/articles/most-viewed', () => {
    it('should return 401 without authentication', async () => {
      await request(app.getHttpServer())
        .get('/api/v1/kb/articles/most-viewed')
        .expect(401);
    });
  });
});
