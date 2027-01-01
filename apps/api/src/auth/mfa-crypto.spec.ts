import {
  decryptSecret,
  encryptSecret,
  generateRecoveryCodes,
  hashRecoveryCode,
  isRecoveryCodeFormat,
  parseRecoveryHashes,
  recoveryCodeMatches,
} from './mfa-crypto';

describe('MFA secret encryption at rest', () => {
  it('round-trips a TOTP secret through encrypt/decrypt', () => {
    const secret = 'JBSWY3DPEHPK3PXP';
    const stored = encryptSecret(secret);
    expect(stored).toMatch(/^enc:v1:/);
    expect(stored).not.toContain(secret);
    expect(decryptSecret(stored)).toBe(secret);
  });

  it('returns null for tampered ciphertext', () => {
    const stored = encryptSecret('JBSWY3DPEHPK3PXP');
    const raw = Buffer.from(stored.slice('enc:v1:'.length), 'base64');
    raw[raw.length - 1] ^= 0xff; // flip a bit in the ciphertext
    const tampered = 'enc:v1:' + raw.toString('base64');
    expect(decryptSecret(tampered)).toBeNull();
  });

  it('passes legacy plaintext values through for backward compatibility', () => {
    expect(decryptSecret('JBSWY3DPEHPK3PXP')).toBe('JBSWY3DPEHPK3PXP');
    expect(decryptSecret(null)).toBeNull();
  });
});

describe('MFA recovery codes', () => {
  it('generates the requested number of unique, well-formed codes', () => {
    const codes = generateRecoveryCodes(10);
    expect(codes).toHaveLength(10);
    expect(new Set(codes).size).toBe(10);
    codes.forEach((code) => expect(isRecoveryCodeFormat(code)).toBe(true));
  });

  it('hashes codes deterministically and matches them (case/space insensitive)', () => {
    const code = generateRecoveryCodes(1)[0];
    const hash = hashRecoveryCode(code);
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
    expect(hashRecoveryCode(code.toLowerCase())).toBe(hash);
    expect(recoveryCodeMatches(` ${code.toLowerCase()} `, [hash])).toBe(true);
    expect(recoveryCodeMatches('XXXX-XXXX', [hash])).toBe(false);
    expect(recoveryCodeMatches(code, [])).toBe(false);
  });

  it('supports single-use consumption semantics via hash lists', () => {
    const codes = generateRecoveryCodes(3);
    let hashes = codes.map(hashRecoveryCode);
    expect(recoveryCodeMatches(codes[1], hashes)).toBe(true);
    hashes = parseRecoveryHashes(JSON.stringify(hashes)).filter((h) => h !== hashRecoveryCode(codes[1]));
    expect(recoveryCodeMatches(codes[1], hashes)).toBe(false);
    expect(recoveryCodeMatches(codes[0], hashes)).toBe(true);
  });

  it('parses stored JSON defensively', () => {
    expect(parseRecoveryHashes(null)).toEqual([]);
    expect(parseRecoveryHashes('not json')).toEqual([]);
    expect(parseRecoveryHashes('["a","b"]')).toEqual(['a', 'b']);
  });
});
