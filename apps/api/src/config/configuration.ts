/**
 * Centralized configuration factory.
 * All environment variables flow through here with sensible defaults.
 */

export const configuration = () => ({
  nodeEnv: process.env.NODE_ENV ?? 'development',
  port: parseInt(process.env.PORT ?? '3000', 10),
  apiUrl: process.env.API_URL ?? 'http://localhost:3000',
  webUrl: process.env.WEB_URL ?? 'http://localhost:5173',
  logLevel: process.env.LOG_LEVEL ?? 'info',
  corsOrigins: process.env.CORS_ORIGINS ?? 'http://localhost:5173',
  database: {
    host: process.env.DATABASE_HOST ?? 'localhost',
    port: parseInt(process.env.DATABASE_PORT ?? '5432', 10),
    user: process.env.DATABASE_USER ?? 'itsm_user',
    password: process.env.DATABASE_PASSWORD ?? 'itsm_pass',
    name: process.env.DATABASE_NAME ?? 'itsm_db',
    ssl: process.env.DATABASE_SSL ?? 'false',
  },
  redis: {
    url: process.env.REDIS_URL ?? 'redis://localhost:6379',
  },
  rabbitmq: {
    url: process.env.RABBITMQ_URL ?? 'amqp://guest:guest@localhost:5672',
  },
  minio: {
    endpoint: process.env.MINIO_ENDPOINT ?? 'localhost:9000',
    accessKey: process.env.MINIO_ACCESS_KEY ?? 'minioadmin',
    secretKey: process.env.MINIO_SECRET_KEY ?? 'minioadmin',
    bucket: process.env.MINIO_BUCKET ?? 'itsm-attachments',
    useSSL: process.env.MINIO_USE_SSL ?? 'false',
  },
  jwt: {
    accessSecret: process.env.JWT_ACCESS_SECRET ?? 'dev-access-secret-change-me',
    refreshSecret: process.env.JWT_REFRESH_SECRET ?? 'dev-refresh-secret-change-me',
    accessTtl: process.env.JWT_ACCESS_TTL ?? '15m',
    refreshTtl: process.env.JWT_REFRESH_TTL ?? '7d',
  },
  ai: {
    serviceUrl: process.env.AI_SERVICE_URL ?? 'http://localhost:8000',
    enableLlm: process.env.AI_ENABLE_LLM === 'true',
    triageThreshold: parseFloat(process.env.AI_TRIAGE_CONFIDENCE_THRESHOLD ?? '0.7'),
    priorityThreshold: parseFloat(process.env.AI_PRIORITY_CONFIDENCE_THRESHOLD ?? '0.7'),
    assignmentThreshold: parseFloat(
      process.env.AI_ASSIGNMENT_CONFIDENCE_THRESHOLD ?? '0.7',
    ),
  },
  smtp: {
    host: process.env.SMTP_HOST ?? 'localhost',
    port: parseInt(process.env.SMTP_PORT ?? '1025', 10),
    user: process.env.SMTP_USER ?? '',
    pass: process.env.SMTP_PASS ?? '',
    from: process.env.SMTP_FROM ?? 'noreply@itsm.local',
  },
  tenantIsolation: process.env.TENANT_ISOLATION_ENABLED === 'true',
});
