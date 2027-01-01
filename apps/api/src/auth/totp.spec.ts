import {
  base32Decode,
  base32Encode,
  buildOtpauthUrl,
  generateMfaSecret,
  generateTotp,
  verifyTotp,
} from './totp';

describe('TOTP / MFA utilities', () => {
  it('generates a 32-char base32 secret that round-trips through decode', () => {
    const secret = generateMfaSecret();
    expect(secret).toMatch(/^[A-Z2-7]{32}$/);
    const bytes = base32Decode(secret);
    expect(bytes.length).toBe(20);
    expect(base32Encode(bytes)).toBe(secret);
  });

  it('produces a 6-digit code and verifies the current step', () => {
    const secret = generateMfaSecret();
    const code = generateTotp(secret);
    expect(code).toMatch(/^\d{6}$/);
    expect(verifyTotp(secret, code)).toBe(true);
  });

  it('rejects malformed or wrong codes', () => {
    const secret = generateMfaSecret();
    expect(verifyTotp(secret, '12345')).toBe(false);
    expect(verifyTotp(secret, 'abcdef')).toBe(false);
    expect(verifyTotp(secret, '000000')).toBe(false);
    expect(verifyTotp(null, '123456')).toBe(false);
  });

  it('builds a valid otpauth provisioning URI', () => {
    const url = buildOtpauthUrl('ada@resolveiq.local', 'SECRETKEY');
    expect(url).toContain('otpauth://totp/ResolveIQ:ada%40resolveiq.local');
    expect(url).toContain('secret=SECRETKEY');
    expect(url).toContain('issuer=ResolveIQ');
  });
});
