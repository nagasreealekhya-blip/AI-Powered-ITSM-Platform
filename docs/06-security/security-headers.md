# Security Headers Verification

The platform enforces defense-in-depth HTTP security headers via the nginx reverse proxy
(`docker/nginx.conf`) and the Kubernetes ingress (`k8s/base/ingress.yaml`).

## Headers enforced

| Header | Purpose | Value |
|--------|---------|-------|
| `Strict-Transport-Security` | Enforce TLS 1.2+ (HSTS) | `max-age=31536000; includeSubDomains` |
| `X-Frame-Options` | Prevent clickjacking | `DENY` |
| `X-Content-Type-Options` | Prevent MIME sniffing | `nosniff` |
| `Content-Security-Policy` | Restrict resource sources | `default-src 'self'; ...` |
| `Referrer-Policy` | Limit referrer leakage | `strict-origin-when-cross-origin` |
| `X-XSS-Protection` | Legacy XSS filter | `1; mode=block` |

## Verification

Headers are not yet instrumented with an automated CI check. To verify manually:

```bash
curl -I https://api.itsm.ai/health
```

Confirm `strict-transport-security`, `x-frame-options`, and `x-content-type-options` are present.

## Roadmap item

Add an automated header assertion test to CI (`scripts/security/header-check.sh`) so category 2.6 moves from `?` to `✓`.
