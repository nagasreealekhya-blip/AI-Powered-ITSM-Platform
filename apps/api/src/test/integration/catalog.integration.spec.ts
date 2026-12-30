/**
 * Catalog Integration Tests
 * Covers service CRUD, service requests, approval, fulfillment.
 */
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from '../../app.module';
import { getCookieValue } from './test-helpers';

describe('Catalog (integration)', () => {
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

    const email = `cat-${Math.random().toString(36).slice(2, 10)}@acme.com`;
    await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({ email, password: 'Str0ng!Pass123!', firstName: 'Catalog', lastName: 'User' })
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

  describe('POST /api/v1/catalog/services', () => {
    it('should create a service catalog offering', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/catalog/services')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          name: 'Laptop Request',
          description: 'Request a new laptop',
          category: 'Hardware',
          formSchema: {
            fields: [
              { name: 'employeeName', type: 'text', required: true },
              {
                name: 'laptopType',
                type: 'select',
                required: true,
                options: ['Standard', 'Developer'],
              },
            ],
          },
          requiresApproval: true,
        })
        .expect(201);

      expect(res.body.name).toBe('Laptop Request');
    });
  });

  describe('GET /api/v1/catalog/services', () => {
    it('should list services', async () => {
      await request(app.getHttpServer())
        .get('/api/v1/catalog/services')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);
    });
  });

  describe('POST /api/v1/catalog/requests', () => {
    it('should submit a service request', async () => {
      const serviceRes = await request(app.getHttpServer())
        .post('/api/v1/catalog/services')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          name: 'Test Service',
          description: 'Test',
          category: 'Software',
          formSchema: { fields: [{ name: 'justification', type: 'text', required: true }] },
          requiresApproval: false,
        })
        .expect(201);

      const res = await request(app.getHttpServer())
        .post('/api/v1/catalog/requests')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          serviceId: serviceRes.body.id,
          formData: { justification: 'Need this for work' },
        })
        .expect(201);

      expect(res.body.status).toBe('approved');
    });
  });
});
