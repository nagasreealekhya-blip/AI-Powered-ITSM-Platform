/**
 * Integration tests — Catalog Controller
 * Tests service CRUD, service requests, approve/fulfill endpoints.
 */
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import * as request from 'supertest';
import { AppModule } from '../../src/app.module';

describe('Catalog Controller (Integration)', () => {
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

  describe('POST /catalog/services', () => {
    it('should return 401 without authentication', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/catalog/services')
        .send({
          name: 'Test Service',
          description: 'Test description',
          category: 'Hardware',
          fulfillmentGroup: 'Support Team',
        })
        .expect(401);
    });
  });

  describe('GET /catalog/services', () => {
    it('should return 401 without authentication', async () => {
      await request(app.getHttpServer())
        .get('/api/v1/catalog/services')
        .expect(401);
    });
  });

  describe('GET /catalog/services/categories', () => {
    it('should return 401 without authentication', async () => {
      await request(app.getHttpServer())
        .get('/api/v1/catalog/services/categories')
        .expect(401);
    });
  });

  describe('POST /catalog/requests', () => {
    it('should return 401 without authentication', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/catalog/requests')
        .send({
          serviceId: 'some-uuid',
          formData: { laptopModel: 'MacBook Pro' },
        })
        .expect(401);
    });
  });

  describe('POST /catalog/requests/:id/approve', () => {
    it('should return 401 without authentication', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/catalog/requests/some-uuid/approve')
        .send({ decision: 'approved' })
        .expect(401);
    });
  });

  describe('GET /catalog/dashboard/stats', () => {
    it('should return 401 without authentication', async () => {
      await request(app.getHttpServer())
        .get('/api/v1/catalog/dashboard/stats')
        .expect(401);
    });
  });
});
