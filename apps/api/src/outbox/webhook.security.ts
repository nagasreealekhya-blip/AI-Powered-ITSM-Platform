import { createHmac, timingSafeEqual } from 'crypto';

/**
 * Sign a raw webhook body with the endpoint's shared secret.
 * Returns the value for the `X-ResolveIQ-Signature` header (`sha256=<hex>`),
 * or null when the endpoint has no secret configured.
 */
export function signPayload(secret: string | null | undefined, rawBody: string): string | null {
  if (!secret) return null;
  const digest = createHmac('sha256', secret).update(rawBody).digest('hex');
  return `sha256=${digest}`;
}

/** Constant-time comparison helper for receivers verifying signatures. */
export function verifySignature(secret: string, rawBody: string, signatureHeader: string): boolean {
  const expected = signPayload(secret, rawBody);
  if (!expected || !signatureHeader) return false;
  const a = Buffer.from(expected);
  const b = Buffer.from(signatureHeader);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}
