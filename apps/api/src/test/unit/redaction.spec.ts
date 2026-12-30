/**
 * Unit tests for the redaction utility.
 * Verifies sensitive fields are redacted recursively and non-sensitive data
 * is preserved.
 */
import { redact } from '../../common/utils/redaction';

type Json = Record<string, unknown>;

describe('redact()', () => {
  it('returns null/undefined as-is', () => {
    expect(redact(null)).toBeNull();
    expect(redact(undefined)).toBeUndefined();
  });

  it('returns primitives unchanged', () => {
    expect(redact('hello')).toBe('hello');
    expect(redact(42)).toBe(42);
    expect(redact(true)).toBe(true);
  });

  it('redacts top-level sensitive keys', () => {
    const obj: Json = {
      username: 'alice',
      password: 'hunter2',
      accessToken: 'abc123',
      email: 'alice@example.com',
    };
    const result = redact(obj) as Json;
    expect(result).toEqual({
      username: 'alice',
      password: '[REDACTED]',
      accessToken: '[REDACTED]',
      email: 'alice@example.com',
    });
    // input not mutated
    expect(obj.password).toBe('hunter2');
  });

  it('redacts nested objects recursively', () => {
    const obj: Json = {
      user: {
        name: 'bob',
        credentials: {
          password: 'secret',
          mfaSecret: 'JBSWY3DPEHPK3PXP',
        },
      },
      public: { visible: true },
    };
    const result = redact(obj) as any;
    expect(result.user.credentials.password).toBe('[REDACTED]');
    expect(result.user.credentials.mfaSecret).toBe('[REDACTED]');
    expect(result.user.name).toBe('bob');
    expect(result.public.visible).toBe(true);
  });

  it('redacts sensitive keys inside arrays', () => {
    const obj: Json = {
      items: [
        { name: 'item1', password: 'p1' },
        { name: 'item2', accessToken: 't2' },
      ],
    };
    const result = redact(obj) as any;
    expect(result.items[0].password).toBe('[REDACTED]');
    expect(result.items[1].accessToken).toBe('[REDACTED]');
    expect(result.items[0].name).toBe('item1');
  });

  it('matches sensitive keys case-insensitively', () => {
    const obj: Json = {
      PASSWORD: 'p1',
      AccessToken: 't1',
      RefreshToken: 't2',
      MFA_SECRET: 's1',
    };
    const result = redact(obj) as Json;
    expect(result.PASSWORD).toBe('[REDACTED]');
    expect(result.AccessToken).toBe('[REDACTED]');
    expect(result.RefreshToken).toBe('[REDACTED]');
    expect(result.MFA_SECRET).toBe('[REDACTED]');
  });

  it('matches sensitive keys by substring', () => {
    const obj: Json = {
      passwordHash: 'hash123',
      refreshTokenHash: 'hash456',
      mfaSecret: 'secret',
      otpauthUrl: 'otpauth://...',
    };
    const result = redact(obj) as Json;
    expect(result.passwordHash).toBe('[REDACTED]');
    expect(result.refreshTokenHash).toBe('[REDACTED]');
    expect(result.mfaSecret).toBe('[REDACTED]');
    expect(result.otpauthUrl).toBe('[REDACTED]');
  });

  it('does not redact keys without sensitive substrings', () => {
    const obj: Json = {
      passphrase: 'not-redacted',
      username: 'alice',
    };
    const result = redact(obj) as Json;
    expect(result.passphrase).toBe('not-redacted');
    expect(result.username).toBe('alice');
  });
});
