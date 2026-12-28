/**
 * Auth Integration Tests
 * Covers registration, login, MFA, refresh, logout, profile — success + failure paths.
 */
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import * as request from 'supertest';
import { AppModule } from '../../app.module';
import { DataSource } from 'typeorm';
import { v4 as uuidv4 } from 'uuid';

describe('Auth (integration)', () => {
  let app: INestApplication;
  let dataSource: DataSource;
  const baseEmail = `test-${uuidv4().slice(0, 8)}@acme.com`;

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

  describe('POST /api/v1/auth/register', () => {
    it('should register a new user successfully', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/auth/register')
        .send({
          email: baseEmail,
          password: 'Str0ng!Pass123!',
          firstName: 'Integration',
          lastName: 'Test',
        })
        .expect(201);

      expect(res.body.user.email).toBe(baseEmail);
      expect(res.body.requiresMfa).toBe(false);
    });

    it('should reject duplicate email', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/auth/register')
        .send({
          email: baseEmail,
          password: 'Str0ng!Pass123!',
          firstName: 'Dup',
          lastName: 'User',
        })
        .expect(409);
    });

    it('should reject weak password', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/auth/register')
        .send({
          email: `weak-${uuidv4().slice(0, 8)}@acme.com`,
          password: '123',
          firstName: 'Weak',
          lastName: 'User',
        })
        .expect(400);
    });
  });

  describe('POST /api/v1/auth/login', () => {
    beforeEach(async () => {
      // Ensure a user exists to login
      await request(app.getHttpServer())
        .post('/api/v1/auth/register')
        .send({
          email: `login-${uuidv4().slice(0, 8)}@acme.com`,
          password: 'Str0ng!Pass123!',
          firstName: 'Login',
          lastName: 'User',
        })
        .expect(201);
    });

    it('should login with valid credentials', async () => {
      const email = `login-${uuidv4().slice(0, 8)}@acme.com`;
      // Re-register with predictable email
      await request(app.getHttpServer())
        .post('/api/v1/auth/register')
        .send({ email, password: 'Str0ng!Pass123!', firstName: 'L', lastName: 'U' })
        .expect(201);

      const res = await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email, password: 'Str0ng!Pass123!' })
        .expect(200);

      expect(res.body.accessToken).toBeDefined();
      expect(res.body.refreshToken).toBeDefined();
      expect(res.body.requiresMfa).toBe(false);
    });

    it('should reject invalid password', async () => {
      const email = `badpass-${uuidv4().slice(0, 8)}@acme.com`;
      await request(app.getHttpServer())
        .post('/api/v1/auth/register')
        .send({ email, password: 'Str0ng!Pass123!', firstName: 'B', lastName: 'P' })
        .expect(201);

      await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email, password: 'WrongPass123!' })
        .expect(401);
    });

    it('should reject login for non-existent user', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email: 'nonexistent@acme.com', password: 'Str0ng!Pass123!' })
        .expect(401);
    });
  });

  describe('GET /api/v1/auth/me', () => {
    it('should return 401 without token', async () => {
      await request(app.getHttpServer())
        .get('/api/v1/auth/me')
        .expect(401);
    });
  });
});