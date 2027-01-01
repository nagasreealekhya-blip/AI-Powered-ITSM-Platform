import { createCipheriv, createDecipheriv, createHash, randomBytes, randomInt, timingSafeEqual } from 'crypto';
import { env } from '../config/env';

const ENC_PREFIX = 'enc:v1:';
const RECOVERY_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // no 0/O/1/I/L look-alikes

function encryptionKey(): Buffer {
  // Prefer a dedicated MFA_ENCRYPTION_KEY; derive from the access secret for
  // zero-config local runs. Production should set a dedicated key.
  const material = env.MFA_ENCRYPTION_KEY || env.JWT_ACCESS_SECRET;
  return createHash('sha256').update(material).digest();
}

/** AES-256-GCM encrypt a TOTP secret for storage (`enc:v1:<iv|tag|data>`). */
export function encryptSecret(plain: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', encryptionKey(), iv);
  const ciphertext = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return ENC_PREFIX + Buffer.concat([iv, tag, ciphertext]).toString('base64');
}

/**
 * Decrypt a stored secret. Legacy plaintext values (pre-encryption) pass
 * through unchanged; tampered values or a rotated key return null.
 */
export function decryptSecret(stored: string | null | undefined): string | null {
  if (!stored) return null;
  if (!stored.startsWith(ENC_PREFIX)) return stored;
  try {
    const raw = Buffer.from(stored.slice(ENC_PREFIX.length), 'base64');
    const iv = raw.subarray(0, 12);
    const tag = raw.subarray(12, 28);
    const data = raw.subarray(28);
    const decipher = createDecipheriv('aes-256-gcm', encryptionKey(), iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(data), decipher.final()]).toString('utf8');
  } catch {
    return null;
  }
}

/** Human-friendly single-use recovery codes, e.g. "K7M2-9XQT". */
export function generateRecoveryCodes(count = 10): string[] {
  const codes: string[] = [];
  for (let i = 0; i < count; i++) {
    let core = '';
    for (let j = 0; j < 8; j++) core += RECOVERY_ALPHABET[randomInt(RECOVERY_ALPHABET.length)];
    codes.push(`${core.slice(0, 4)}-${core.slice(4)}`);
  }
  return codes;
}

/** Normalize + hash a recovery code for storage/lookup. */
export function hashRecoveryCode(code: string): string {
  return createHash('sha256').update(code.trim().toUpperCase().replace(/\s+/g, '')).digest('hex');
}

export function isRecoveryCodeFormat(code: string): boolean {
  return /^[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(code.trim().toUpperCase());
}

export function recoveryCodeMatches(code: string, hashes: string[]): boolean {
  if (!code || !hashes?.length) return false;
  const candidate = Buffer.from(hashRecoveryCode(code));
  return hashes.some((stored) => {
    const storedBuf = Buffer.from(stored);
    return storedBuf.length === candidate.length && timingSafeEqual(storedBuf, candidate);
  });
}

/** Parse the stored JSON array of hashes defensively. */
export function parseRecoveryHashes(raw: string | null | undefined): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}
