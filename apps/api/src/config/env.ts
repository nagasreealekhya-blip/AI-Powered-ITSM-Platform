import { z } from 'zod';
import 'dotenv/config';

/**
 * Centralized, validated environment. Defaults make local `npm run dev` work
 * with zero configuration; production must supply strong secrets and a real DB.
 */
const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().default(3001),
  API_PREFIX: z.string().default('api/v1'),
  DATABASE_URL: z.string().default('file:./resolveiq.db'),

  JWT_ACCESS_SECRET: z.string().min(8).default('resolveiq-dev-access-secret-change-me-0123456789'),
  JWT_REFRESH_SECRET: z.string().min(8).default('resolveiq-dev-refresh-secret-change-me-0123456789'),
  JWT_ACCESS_TTL: z.string().default('15m'),
  JWT_REFRESH_TTL: z.string().default('7d'),
  BCRYPT_ROUNDS: z.coerce.number().default(10),

  CORS_ORIGINS: z.string().default('http://localhost:5173,http://127.0.0.1:5173'),

  AI_PROVIDER: z.enum(['local', 'ollama', 'openai']).default('local'),
  AI_FALLBACK_CHAIN: z.string().default('local,ollama,openai'),
  OLLAMA_BASE_URL: z.string().default('http://localhost:11434'),
  OLLAMA_MODEL: z.string().default('qwen3:4b'),
  OPENAI_API_KEY: z.string().default(''),
  OPENAI_MODEL: z.string().default('gpt-4o-mini'),

  REDIS_URL: z.string().default(''),
  MAX_ATTACHMENT_SIZE_MB: z.coerce.number().default(25),
  UPLOAD_DIR: z.string().default('uploads'),
  EMAIL_FROM: z.string().default('ResolveIQ <no-reply@resolveiq.local>'),
  // When no SMTP host is set, mail uses nodemailer's in-memory JSON transport
  // (safe local/dev/test fallback — nothing leaves the machine).
  EMAIL_NOTIFICATIONS_ENABLED: z.enum(['true', 'false']).default('true'),
  SMTP_HOST: z.string().default(''),
  SMTP_PORT: z.coerce.number().default(587),
  SMTP_SECURE: z.enum(['true', 'false']).default('false'),
  SMTP_USER: z.string().default(''),
  SMTP_PASS: z.string().default(''),
  // AES-256 key material for MFA secrets at rest; falls back to a derivation
  // from JWT_ACCESS_SECRET when unset (dev only — set a dedicated key in prod).
  MFA_ENCRYPTION_KEY: z.string().default(''),

  // Rate limiting (milliseconds window + max requests per IP per window).
  THROTTLE_TTL: z.coerce.number().default(60_000),
  THROTTLE_LIMIT: z.coerce.number().default(300),

  // Explicit opt-in for the bundled docker-compose demo, which ships local
  // default secrets. Real production deployments must set strong secrets.
  ALLOW_INSECURE_DEFAULTS: z.enum(['true', 'false']).default('false'),
});

const DEV_ACCESS_SECRET = 'resolveiq-dev-access-secret-change-me-0123456789';
const DEV_REFRESH_SECRET = 'resolveiq-dev-refresh-secret-change-me-0123456789';

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  // eslint-disable-next-line no-console
  console.error('❌ Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  throw new Error('Invalid environment configuration');
}

if (
  parsed.data.NODE_ENV === 'production' &&
  parsed.data.ALLOW_INSECURE_DEFAULTS !== 'true' &&
  (parsed.data.JWT_ACCESS_SECRET === DEV_ACCESS_SECRET ||
    parsed.data.JWT_REFRESH_SECRET === DEV_REFRESH_SECRET ||
    parsed.data.JWT_ACCESS_SECRET.length < 16 ||
    parsed.data.JWT_REFRESH_SECRET.length < 16)
) {
  throw new Error(
    'Insecure JWT secrets in production. Set strong JWT_ACCESS_SECRET/JWT_REFRESH_SECRET ' +
      '(or set ALLOW_INSECURE_DEFAULTS=true only for an isolated demo).',
  );
}

export const env = parsed.data;
export const isProd = env.NODE_ENV === 'production';
export const corsOrigins = env.CORS_ORIGINS.split(',').map((o) => o.trim()).filter(Boolean);
