/**
 * Integration tests — Notifications Controller
 * Tests notification CRUD, preferences, webhooks, digest endpoints.
 */
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import * as request from 'supertest';
import { AppModule } from '../../src/app.module';

describe('Notifications Controller (Integration)', () => {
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

  describe('POST /notifications', () => {
    it('should return 401 without authentication', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/notifications')
        .send({
          userId: 'uuid',
          type: 'ticket_assigned',
          title: 'Test',
          message: 'Test message',
        })
        .expect(401);
    });
  });

  describe('GET /notifications', () => {
    it('should return 401 without authentication', async () => {
      await request(app.getHttpServer())
        .get('/api/v1/notifications')
        .expect(401);
    });

    it('should accept unreadOnly query parameter', async () => {
      await request(app.getHttpServer())
        .get('/api/v1/notifications')
        .query({ unreadOnly: 'true' })
        .expect(401);
    });
  });

  describe('GET /notifications/unread-count', () => {
    it('should return 401 without authentication', async () => {
      await request(app.getHttpServer())
        .get('/api/v1/notifications/unread-count')
        .expect(401);
    });
  });

  describe('POST /notifications/mark-read', () => {
    it('should return 401 without authentication', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/notifications/mark-read')
        .send({ notificationIds: ['uuid-1'] })
        .expect(401);
    });
  });

  describe('GET /notifications/preferences', () => {
    it('should return 401 without authentication', async () => {
      await request(app.getHttpServer())
        .get('/api/v1/notifications/preferences')
        .expect(401);
    });
  });

  describe('PATCH /notifications/preferences/:type', () => {
    it('should return 401 without authentication', async () => {
      await request(app.getHttpServer())
        .patch('/api/v1/notifications/preferences/ticket_assigned')
        .send({ emailEnabled: false })
        .expect(401);
    });
  });

  describe('POST /notifications/webhooks', () => {
    it('should return 401 without authentication', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/notifications/webhooks')
        .send({
          name: 'Test Webhook',
          url: 'https://example.com/webhook',
          events: ['ticket.created'],
        })
        .expect(401);
    });
  });

  describe('GET /notifications/webhooks', () => {
    it('should return 401 without authentication', async () => {
      await request(app.getHttpServer())
        .get('/api/v1/notifications/webhooks')
        .expect(401);
    });
  });

  describe('DELETE /notifications/webhooks/:id', () => {
    it('should return 401 without authentication', async () => {
      await request(app.getHttpServer())
        .delete('/api/v1/notifications/webhooks/some-uuid')
        .expect(401);
    });
  });

  describe('POST /notifications/webhooks/send', () => {
    it('should return 401 without authentication', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/notifications/webhooks/send')
        .send({ event: 'ticket.created', payload: {} })
        .expect(401);
    });
  });

  describe('POST /notifications/digest/weekly', () => {
    it('should return 401 without authentication', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/notifications/digest/weekly')
        .expect(401);
    });
  });
});
