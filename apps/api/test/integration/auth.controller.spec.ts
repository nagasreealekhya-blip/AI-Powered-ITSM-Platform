/**
 * Integration tests — Auth Controller
 * Tests full HTTP request/response cycle against the NestJS app.
 * Uses a test database (PostgreSQL via Testcontainers or local).
 */
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import * as request from 'supertest';
import { AppModule } from '../../src/app.module';
import { DataSource } from 'typeorm';

describe('Auth Controller (Integration)', () => {
  let app: INestApplication;
  let dataSource: DataSource;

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

    dataSource = app.get(DataSource);
  });

  afterAll(async () => {
    await app.close();
  });

  describe('POST /auth/register', () => {
    it('should register a new user and return 201', async () => {
      const response = await request(app.getHttpServer())
        .post('/api/v1/auth/register')
        .send({
          email: `test-${Date.now()}@corp.com`,
          password: 'Str0ng!Pass123',
          firstName: 'Test',
          lastName: 'User',
        })
        .expect(201);

      expect(response.body.data.user.email).toContain('@corp.com');
      expect(response.body.data.user.isVerified).toBe(false);
    });

    it('should reject invalid email', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/auth/register')
        .send({
          email: 'not-an-email',
          password: 'Str0ng!Pass123',
          firstName: 'Test',
          lastName: 'User',
        })
        .expect(400);
    });

    it('should reject weak password (< 12 chars)', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/auth/register')
        .send({
          email: `test-${Date.now()}@corp.com`,
          password: 'weak',
          firstName: 'Test',
          lastName: 'User',
        })
        .expect(400);
    });

    it('should reject duplicate email', async () => {
      const email = `dup-${Date.now()}@corp.com`;
      await request(app.getHttpServer())
        .post('/api/v1/auth/register')
        .send({ email, password: 'Str0ng!Pass123', firstName: 'Test', lastName: 'User' });

      await request(app.getHttpServer())
        .post('/api/v1/auth/register')
        .send({ email, password: 'Str0ng!Pass123', firstName: 'Test2', lastName: 'User2' })
        .expect(409);
    });
  });

  describe('POST /auth/login', () => {
    beforeEach(async () => {
      // Register a user for login tests
      const email = `login-${Date.now()}@corp.com`;
      await request(app.getHttpServer())
        .post('/api/v1/auth/register')
        .send({ email, password: 'Str0ng!Pass123', firstName: 'Login', lastName: 'Test' });
      // Note: login will fail without email verification or proper password hashing flow
      // These tests validate the endpoint structure, not full auth flow without DB seeding
    });

    it('should return 401 for invalid credentials', async () => {
      const response = await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email: 'nonexistent@corp.com', password: 'Str0ng!Pass123' });

      expect([401, 400]).toContain(response.status);
    });

    it('should return 400 for missing fields', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email: 'test@corp.com' })
        .expect(400);
    });
  });

  describe('POST /auth/logout', () => {
    it('should return 401 without authentication', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/auth/logout')
        .expect(401);
    });
  });

  describe('GET /auth/me', () => {
    it('should return 401 without authentication', async () => {
      await request(app.getHttpServer())
        .get('/api/v1/auth/me')
        .expect(401);
    });
  });
});
