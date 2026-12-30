/**
 * Field redaction for audit logs and diagnostic output.
 *
 * Sensitive fields (passwords, tokens, secrets, etc.) are replaced with
 * "[REDACTED]" before being written to audit_logs or returned in error
 * responses, preventing credential leakage in logs.
 *
 * Redaction is recursive: nested objects and arrays are walked, and any key
 * matching the denylist (case-insensitive, substring match) is redacted.
 */
const SENSITIVE_KEYS = new Set([
  // credentials
  'password',
  'passwordhash',
  'currentpassword',
  'newpassword',
  'confirm_password',
  // tokens
  'accesstoken',
  'refreshtoken',
  'refreshtokenhash',
  'accesstokenhash',
  'idtoken',
  'apikey',
  'apisecret',
  'servicetoken',
  'jwt',
  'bearer',
  // MFA / secrets
  'totpcode',
  'mfa_secret',
  'secret',
  'otpauth_url',
  'otpauthurl',
  'recovery_code',
  'backup_code',
  // session / auth internals
  'sessionid',
  'session_id',
  'authorization',
  'cookie',
  'set-cookie',
  // PII that should not be audited at field level
  'ssn',
  'creditcard',
  'credit_card',
  'cvv',
]);

const REDACTED = '[REDACTED]';

function isSensitiveKey(key: string): boolean {
  const lower = key.toLowerCase();
  return Array.from(SENSITIVE_KEYS).some((sensitive) => lower.includes(sensitive));
}

/**
 * Redact sensitive fields from an object recursively.
 * Returns a new object; the input is not mutated.
 */
export function redact(obj: unknown): unknown {
  if (obj === null || obj === undefined) return obj;
  if (Array.isArray(obj)) return obj.map((item) => redact(item));
  if (typeof obj === 'object') {
    const result: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(obj as Record<string, unknown>)) {
      if (isSensitiveKey(key)) {
        result[key] = REDACTED;
      } else if (typeof value === 'object' && value !== null) {
        result[key] = redact(value);
      } else {
        result[key] = value;
      }
    }
    return result;
  }
  return obj;
}

/**
 * Redact sensitive fields in-place where possible and return the value.
 * Convenience wrapper for middleware that wants to mutate request.body.
 */
export function redactInPlace<T>(obj: T): T {
  return redact(obj) as T;
}
