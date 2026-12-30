/**
 * Auth Integration Tests
 * Covers registration, login, MFA, refresh, logout, profile — success + failure paths.
 */
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from '../../app.module';
import { DataSource } from 'typeorm';
import { v4 as uuidv4 } from 'uuid';
import { cookieHeaderFromSetCookie, getCookieValue } from './test-helpers';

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
      })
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

      expect(res.body.accessToken).toBeUndefined();
      expect(res.body.refreshToken).toBeUndefined();
      expect(res.body.requiresMfa).toBe(false);
      expect(res.body.user.email).toBe(email);
      expect(Array.isArray(res.body.roles)).toBe(true);
      expect(Array.isArray(res.body.permissions)).toBe(true);
      expect(res.body.tenant.id).toBeDefined();
      expect(typeof res.body.csrfToken).toBe('string');

      const setCookie = res.headers['set-cookie'];
      expect(getCookieValue(setCookie, 'access_token')).toBeTruthy();
      expect(getCookieValue(setCookie, 'refresh_token')).toBeTruthy();
      expect(getCookieValue(setCookie, 'csrf_token')).toBe(res.body.csrfToken);
      // Access/refresh tokens must be HttpOnly.
      const rawCookies = Array.isArray(setCookie) ? setCookie : [setCookie];
      const accessCookie = rawCookies.find((cookie) => cookie.startsWith('access_token='));
      const refreshCookie = rawCookies.find((cookie) => cookie.startsWith('refresh_token='));
      expect(accessCookie?.toLowerCase()).toContain('httponly');
      expect(refreshCookie?.toLowerCase()).toContain('httponly');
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
      await request(app.getHttpServer()).get('/api/v1/auth/me').expect(401);
    });

    it('should return the profile when authenticated via cookie', async () => {
      const email = `me-${uuidv4().slice(0, 8)}@acme.com`;
      await request(app.getHttpServer())
        .post('/api/v1/auth/register')
        .send({ email, password: 'Str0ng!Pass123!', firstName: 'Me', lastName: 'User' })
        .expect(201);
      const login = await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email, password: 'Str0ng!Pass123!' })
        .expect(200);

      const res = await request(app.getHttpServer())
        .get('/api/v1/auth/me')
        .set('Cookie', cookieHeaderFromSetCookie(login.headers['set-cookie']))
        .expect(200);

      expect(res.body.email).toBe(email);
      expect(res.body.tenantId).toBeDefined();
      expect(Array.isArray(res.body.roles)).toBe(true);
      expect(Array.isArray(res.body.permissions)).toBe(true);
    });
  });

  describe('Cookie session lifecycle', () => {
    async function loginFresh() {
      const email = `session-${uuidv4().slice(0, 8)}@acme.com`;
      await request(app.getHttpServer())
        .post('/api/v1/auth/register')
        .send({ email, password: 'Str0ng!Pass123!', firstName: 'Session', lastName: 'User' })
        .expect(201);
      return request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email, password: 'Str0ng!Pass123!' })
        .expect(200);
    }

    it('refresh requires CSRF token and rotates cookies', async () => {
      const login = await loginFresh();
      const cookieHeader = cookieHeaderFromSetCookie(login.headers['set-cookie']);
      const csrfToken = getCookieValue(login.headers['set-cookie'], 'csrf_token');

      await request(app.getHttpServer())
        .post('/api/v1/auth/refresh')
        .set('Cookie', cookieHeader)
        .set('X-CSRF-Token', csrfToken)
        .expect(200);

      await request(app.getHttpServer())
        .post('/api/v1/auth/refresh')
        .set('Cookie', cookieHeader)
        .expect(403);

      // Rotated token cannot be replayed even with a valid CSRF pair.
      await request(app.getHttpServer())
        .post('/api/v1/auth/refresh')
        .set('Cookie', cookieHeader)
        .set('X-CSRF-Token', csrfToken)
        .expect(401);
    });

    it('refresh rejects missing refresh cookie', async () => {
      const login = await loginFresh();
      const csrfToken = getCookieValue(login.headers['set-cookie'], 'csrf_token');
      const accessOnly = `access_token=${getCookieValue(login.headers['set-cookie'], 'access_token')}; csrf_token=${csrfToken}`;

      await request(app.getHttpServer())
        .post('/api/v1/auth/refresh')
        .set('Cookie', accessOnly)
        .set('X-CSRF-Token', csrfToken)
        .expect(401);
    });

    it('cookie-authenticated mutation rejects missing CSRF token', async () => {
      const login = await loginFresh();
      const cookieHeader = cookieHeaderFromSetCookie(login.headers['set-cookie']);

      await request(app.getHttpServer())
        .post('/api/v1/auth/change-password')
        .set('Cookie', cookieHeader)
        .send({ currentPassword: 'Str0ng!Pass123!', newPassword: 'N3w!Pass12345' })
        .expect(403);

      await request(app.getHttpServer())
        .post('/api/v1/auth/change-password')
        .set('Cookie', cookieHeader)
        .set('X-CSRF-Token', getCookieValue(login.headers['set-cookie'], 'csrf_token'))
        .send({ currentPassword: 'Str0ng!Pass123!', newPassword: 'N3w!Pass12345' })
        .expect(200);
    });

    it('logout clears cookies and revokes the session', async () => {
      const login = await loginFresh();
      const cookieHeader = cookieHeaderFromSetCookie(login.headers['set-cookie']);
      const refreshToken = getCookieValue(login.headers['set-cookie'], 'refresh_token');
      const csrfToken = getCookieValue(login.headers['set-cookie'], 'csrf_token');

      await request(app.getHttpServer())
        .post('/api/v1/auth/logout')
        .set('Cookie', cookieHeader)
        .set('X-CSRF-Token', csrfToken)
        .expect(200);

      // Session was revoked -> refresh token no longer accepted.
      await request(app.getHttpServer())
        .post('/api/v1/auth/refresh')
        .set('Cookie', `refresh_token=${refreshToken}; csrf_token=${csrfToken}`)
        .set('X-CSRF-Token', csrfToken)
        .expect(401);
    });
  });
});
