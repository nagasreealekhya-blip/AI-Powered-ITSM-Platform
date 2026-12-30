/**
 * Environment validation schema.
 * Fails fast on startup if required vars are missing or invalid.
 *
 * Canonical database variables are DATABASE_HOST / DATABASE_PORT / DATABASE_USER /
 * DATABASE_PASSWORD / DATABASE_NAME. Keep .env.example, docker-compose.yml and CI in sync.
 */
import * as Joi from 'joi';

export const validationSchema = Joi.object({
  NODE_ENV: Joi.string()
    .valid('development', 'staging', 'production', 'test')
    .default('development'),
  PORT: Joi.number().default(3000),
  API_URL: Joi.string().uri().optional(),
  WEB_URL: Joi.string().uri().optional(),
  DATABASE_HOST: Joi.string().required(),
  DATABASE_PORT: Joi.number().port().default(5432),
  DATABASE_USER: Joi.string().required(),
  DATABASE_PASSWORD: Joi.string().allow('').required(),
  DATABASE_NAME: Joi.string().required(),
  DATABASE_SSL: Joi.string().valid('true', 'false').default('false'),
  // Optional legacy connection string; not used by the TypeORM configuration.
  DATABASE_URL: Joi.string().optional(),
  REDIS_URL: Joi.string().required(),
  RABBITMQ_URL: Joi.string().required(),
  JWT_ACCESS_SECRET: Joi.string().min(32).required(),
  JWT_REFRESH_SECRET: Joi.string().min(32).required(),
  JWT_ACCESS_TTL: Joi.string().default('15m'),
  JWT_REFRESH_TTL: Joi.string().default('7d'),
  CORS_ORIGINS: Joi.string().default('http://localhost:5173'),
  LOG_LEVEL: Joi.string().valid('error', 'warn', 'info', 'debug').default('info'),
  MINIO_ENDPOINT: Joi.string().optional(),
  MINIO_ACCESS_KEY: Joi.string().allow('').optional(),
  MINIO_SECRET_KEY: Joi.string().allow('').optional(),
  MINIO_BUCKET: Joi.string().optional(),
  MINIO_USE_SSL: Joi.string().valid('true', 'false').optional(),
  AI_SERVICE_URL: Joi.string().uri().optional(),
  AI_SERVICE_TOKEN: Joi.string().min(16).required(),
  AI_ENABLE_LLM: Joi.string().valid('true', 'false').optional(),
  TENANT_ISOLATION_ENABLED: Joi.string().valid('true', 'false').optional(),
});
