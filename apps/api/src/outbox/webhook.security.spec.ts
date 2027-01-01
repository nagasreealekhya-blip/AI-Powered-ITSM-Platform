import { signPayload, verifySignature } from './webhook.security';

describe('Webhook signature helpers', () => {
  it('produces a deterministic sha256 signature', () => {
    const sig = signPayload('topsecret', '{"a":1}');
    expect(sig).toMatch(/^sha256=[0-9a-f]{64}$/);
    expect(signPayload('topsecret', '{"a":1}')).toBe(sig);
  });

  it('changes with the body or secret', () => {
    const base = signPayload('s', 'body')!;
    expect(signPayload('s', 'body2')).not.toBe(base);
    expect(signPayload('s2', 'body')).not.toBe(base);
  });

  it('returns null without a secret and verifies valid signatures', () => {
    expect(signPayload('', 'body')).toBeNull();
    const sig = signPayload('s', 'body')!;
    expect(verifySignature('s', 'body', sig)).toBe(true);
    expect(verifySignature('s', 'tampered', sig)).toBe(false);
  });
});
