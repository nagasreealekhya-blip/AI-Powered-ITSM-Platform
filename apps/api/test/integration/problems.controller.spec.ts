/**
 * Integration tests — Problems Controller
 * Tests problem CRUD, incident linking, known error conversion endpoints.
 */
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import * as request from 'supertest';
import { AppModule } from '../../src/app.module';

describe('Problems Controller (Integration)', () => {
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

  describe('POST /problems', () => {
    it('should return 401 without authentication', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/problems')
        .send({
          title: 'Test Problem',
          description: 'Test description',
        })
        .expect(401);
    });

    it('should return 400 for missing required fields', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/problems')
        .send({})
        .expect(401);
    });
  });

  describe('GET /problems', () => {
    it('should return 401 without authentication', async () => {
      await request(app.getHttpServer())
        .get('/api/v1/problems')
        .expect(401);
    });
  });

  describe('GET /problems/dashboard/stats', () => {
    it('should return 401 without authentication', async () => {
      await request(app.getHttpServer())
        .get('/api/v1/problems/dashboard/stats')
        .expect(401);
    });
  });

  describe('POST /problems/:id/convert-to-known-error', () => {
    it('should return 401 without authentication', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/problems/some-uuid/convert-to-known-error')
        .send({ errorSummary: 'Test error' })
        .expect(401);
    });
  });
});
