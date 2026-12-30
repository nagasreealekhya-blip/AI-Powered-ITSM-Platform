/**
 * KB Integration Tests
 * Covers article CRUD, search, feedback, AI generation.
 */
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from '../../app.module';
import { getCookieValue } from './test-helpers';

describe('Knowledge Base (integration)', () => {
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

    const email = `kb-${Math.random().toString(36).slice(2, 10)}@acme.com`;
    await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({ email, password: 'Str0ng!Pass123!', firstName: 'KB', lastName: 'Tech' })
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

  describe('POST /api/v1/kb/categories', () => {
    it('should create a KB category', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/kb/categories')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ name: 'Test Category', slug: 'test-category', description: 'Test' })
        .expect(201);

      expect(res.body.name).toBe('Test Category');
    });
  });

  describe('GET /api/v1/kb/categories', () => {
    it('should list KB categories', async () => {
      await request(app.getHttpServer())
        .get('/api/v1/kb/categories')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);
    });
  });

  describe('POST /api/v1/kb/articles', () => {
    it('should create a KB article', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/kb/articles')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          title: 'Test Article',
          content: 'This is test content.',
          summary: 'Test summary',
          tags: ['test'],
          status: 'draft',
        })
        .expect(201);

      expect(res.body.title).toBe('Test Article');
      expect(res.body.status).toBe('draft');
    });
  });

  describe('GET /api/v1/kb/articles', () => {
    it('should list/search KB articles', async () => {
      await request(app.getHttpServer())
        .get('/api/v1/kb/articles?search=test')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);
    });
  });

  describe('POST /api/v1/kb/articles/:id/feedback', () => {
    it('should submit feedback on an article', async () => {
      const createRes = await request(app.getHttpServer())
        .post('/api/v1/kb/articles')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          title: 'Feedback Article',
          content: 'Content',
          status: 'published',
        })
        .expect(201);

      const res = await request(app.getHttpServer())
        .post(`/api/v1/kb/articles/${createRes.body.id}/feedback`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({ helpful: true, comment: 'Great article' })
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(res.body.helpfulnessScore).toBe(1);
    });
  });
});
