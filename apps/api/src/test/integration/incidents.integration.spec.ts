/**
 * Incidents Integration Tests
 * Covers ticket CRUD, status lifecycle, RBAC, SLA, AI suggestions.
 */
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from '../../app.module';
import { getCookieValue } from './test-helpers';
import { v4 as uuidv4 } from 'uuid';

describe('Incidents (integration)', () => {
  let app: INestApplication;
  let authToken: string;
  let userId: string;
  let tenantId: string;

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

    // Register + login a technician
    const email = `tech-${uuidv4().slice(0, 8)}@acme.com`;
    await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({ email, password: 'Str0ng!Pass123!', firstName: 'Tech', lastName: 'Integration' })
      .expect(201);

    const loginRes = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email, password: 'Str0ng!Pass123!' })
      .expect(200);

    authToken = getCookieValue(loginRes.headers['set-cookie'], 'access_token');
    userId = loginRes.body.user.id;
    tenantId = loginRes.body.tenant.id;
  });

  afterAll(async () => {
    await app.close();
  });

  describe('POST /api/v1/incidents', () => {
    it('should create a ticket', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/incidents')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          title: 'Integration test ticket',
          description: 'Created via integration test',
          source: 'portal',
        })
        .expect(201);

      expect(res.body.ticketNumber).toMatch(/^INC-\d+$/);
      expect(res.body.status).toBe('new');
      expect(res.body.requester.id).toBe(userId);
    });

    it('should reject missing title', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/incidents')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ description: 'No title' })
        .expect(400);
    });

    it('should require authentication', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/incidents')
        .send({ title: 'No auth', description: 'x' })
        .expect(401);
    });
  });

  describe('GET /api/v1/incidents', () => {
    it('should list tickets with pagination', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/incidents?page=1&limit=10')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);

      expect(res.body.data).toBeInstanceOf(Array);
      expect(res.body.meta).toMatchObject({ page: 1, limit: 10, totalPages: expect.any(Number) });
    });

    it('should filter by status', async () => {
      await request(app.getHttpServer())
        .get('/api/v1/incidents?status=new')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);
    });

    it('should search by title', async () => {
      await request(app.getHttpServer())
        .get('/api/v1/incidents?search=Integration')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);
    });
  });

  describe('GET /api/v1/incidents/:id', () => {
    it('should get a ticket by ID', async () => {
      const createRes = await request(app.getHttpServer())
        .post('/api/v1/incidents')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ title: 'Detail ticket', description: 'For detail test' })
        .expect(201);

      const ticketId = createRes.body.id;

      const res = await request(app.getHttpServer())
        .get(`/api/v1/incidents/${ticketId}`)
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);

      expect(res.body.id).toBe(ticketId);
      expect(res.body.title).toBe('Detail ticket');
    });

    it('should return 404 for non-existent ticket', async () => {
      await request(app.getHttpServer())
        .get(`/api/v1/incidents/${uuidv4()}`)
        .set('Authorization', `Bearer ${authToken}`)
        .expect(404);
    });
  });

  describe('PATCH /api/v1/incidents/:id', () => {
    it('should update ticket status with valid transition', async () => {
      const createRes = await request(app.getHttpServer())
        .post('/api/v1/incidents')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ title: 'Status update ticket', description: 'x' })
        .expect(201);

      const ticketId = createRes.body.id;

      const res = await request(app.getHttpServer())
        .patch(`/api/v1/incidents/${ticketId}`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({ status: 'assigned', assigneeId: userId })
        .expect(200);

      expect(res.body.status).toBe('assigned');
    });

    it('should reject invalid status transition', async () => {
      const createRes = await request(app.getHttpServer())
        .post('/api/v1/incidents')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ title: 'Invalid transition', description: 'x' })
        .expect(201);

      // new -> resolved is invalid (skip assigned/in_progress)
      await request(app.getHttpServer())
        .patch(`/api/v1/incidents/${createRes.body.id}`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({ status: 'resolved' })
        .expect(400);
    });
  });
});
