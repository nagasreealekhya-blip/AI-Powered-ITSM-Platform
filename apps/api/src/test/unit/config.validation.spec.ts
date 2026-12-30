import { validationSchema } from '../../config/validation';
import { configuration } from '../../config/configuration';

const validEnv = {
  NODE_ENV: 'test',
  DATABASE_HOST: 'localhost',
  DATABASE_PORT: '5432',
  DATABASE_USER: 'itsm_user',
  DATABASE_PASSWORD: 'itsm_pass',
  DATABASE_NAME: 'itsm_test',
  REDIS_URL: 'redis://localhost:6379',
  RABBITMQ_URL: 'amqp://guest:guest@localhost:5672',
  JWT_ACCESS_SECRET: 'a'.repeat(32),
  JWT_REFRESH_SECRET: 'b'.repeat(32),
  AI_SERVICE_TOKEN: 'c'.repeat(32),
};

describe('environment validation', () => {
  it('accepts a valid environment and applies defaults', () => {
    const { error, value } = validationSchema.validate(validEnv, {
      allowUnknown: true,
    });
    expect(error).toBeUndefined();
    expect(value.DATABASE_PORT).toBe(5432);
    expect(value.NODE_ENV).toBe('test');
  });

  it.each([
    ['DATABASE_HOST'],
    ['DATABASE_USER'],
    ['DATABASE_NAME'],
    ['REDIS_URL'],
    ['RABBITMQ_URL'],
    ['JWT_ACCESS_SECRET'],
    ['JWT_REFRESH_SECRET'],
    ['AI_SERVICE_TOKEN'],
  ])('fails when required variable %s is missing', (key) => {
    const env: Record<string, string> = { ...validEnv };
    delete env[key];
    const { error } = validationSchema.validate(env, { allowUnknown: true });
    expect(error).toBeDefined();
  });

  it('rejects weak JWT secrets and short AI service tokens', () => {
    expect(
      validationSchema.validate({ ...validEnv, JWT_ACCESS_SECRET: 'short' }, { allowUnknown: true })
        .error
    ).toBeDefined();
    expect(
      validationSchema.validate({ ...validEnv, AI_SERVICE_TOKEN: 'short' }, { allowUnknown: true })
        .error
    ).toBeDefined();
  });
});

describe('configuration factory', () => {
  const original = { ...process.env };

  afterEach(() => {
    process.env = { ...original };
  });

  it('maps canonical environment variables to typed config', () => {
    process.env.DATABASE_HOST = 'db.internal';
    process.env.DATABASE_PORT = '6543';
    process.env.DATABASE_USER = 'app';
    process.env.DATABASE_PASSWORD = 'secret';
    process.env.DATABASE_NAME = 'itsm';
    process.env.AI_SERVICE_TOKEN = 'token-0123456789abcdef';
    process.env.AI_SERVICE_URL = 'http://ai:8000';

    const cfg = configuration();
    expect(cfg.database).toMatchObject({
      host: 'db.internal',
      port: 6543,
      user: 'app',
      password: 'secret',
      name: 'itsm',
    });
    expect(cfg.ai.serviceToken).toBe('token-0123456789abcdef');
    expect(cfg.ai.serviceUrl).toBe('http://ai:8000');
  });
});
