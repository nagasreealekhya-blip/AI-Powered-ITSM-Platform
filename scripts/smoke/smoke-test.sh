#!/usr/bin/env bash
# Smoke test suite — verifies critical paths after deployment.
# Exit non-zero on any failure. Intended for CI gate and post-deploy validation.
set -euo pipefail

API_URL="${API_URL:-http://localhost:3000}"
WEB_URL="${WEB_URL:-http://localhost:5173}"
AI_URL="${AI_URL:-http://localhost:8000}"
TIMEOUT="${TIMEOUT:-10}"

PASS=0
FAIL=0

pass() { echo "PASS: $1"; PASS=$((PASS + 1)); }
fail() { echo "FAIL: $1"; FAIL=$((FAIL + 1)); }

http_get() {
  curl -s -o /dev/null -w "%{http_code}" --max-time "$TIMEOUT" "$1"
}

http_post() {
  curl -s -o /dev/null -w "%{http_code}" --max-time "$TIMEOUT" \
    -X POST -H "Content-Type: application/json" -d "$2" "$1"
}

echo "=== ITSM Platform Smoke Tests ==="
echo "API_URL=$API_URL  WEB_URL=$WEB_URL  AI_URL=$AI_URL"
echo

# 1. API health endpoints
echo "--- API Health ---"
code=$(http_get "$API_URL/health")
if [ "$code" = "200" ]; then pass "/health returns 200"; else fail "/health returned $code"; fi

code=$(http_get "$API_URL/ready")
if [ "$code" = "200" ]; then pass "/ready returns 200"; else fail "/ready returned $code"; fi

code=$(http_get "$API_URL/live")
if [ "$code" = "200" ]; then pass "/live returns 200"; else fail "/live returned $code"; fi

# 2. API OpenAPI / Swagger
echo "--- API Contracts ---"
code=$(http_get "$API_URL/api")
if [ "$code" = "200" ] || [ "$code" = "302" ] || [ "$code" = "401" ]; then
  pass "/api (Swagger) reachable ($code)"
else
  fail "/api returned $code"
fi

# 3. AI service health
echo "--- AI Service ---"
code=$(http_get "$AI_URL/health")
if [ "$code" = "200" ]; then pass "AI /health returns 200"; else fail "AI /health returned $code"; fi

code=$(http_post "$AI_URL/api/v1/triage/status" '{"tenantId":"smoke-tenant"}')
if [ "$code" = "200" ] || [ "$code" = "400" ]; then
  pass "AI triage/status reachable ($code)"
else
  fail "AI triage/status returned $code"
fi

# 4. Web app reachable
echo "--- Frontend ---"
code=$(http_get "$WEB_URL/")
if [ "$code" = "200" ]; then pass "Web root returns 200"; else fail "Web root returned $code"; fi

# 5. Auth endpoint (expect 401/400 for missing creds — proves route exists)
echo "--- Auth ---"
code=$(http_post "$API_URL/api/v1/auth/login" '{"email":"","password":""}')
if [ "$code" = "400" ] || [ "$code" = "401" ] || [ "$code" = "422" ]; then
  pass "Auth login route exists ($code)"
else
  fail "Auth login returned unexpected $code"
fi

echo
echo "=== Results: $PASS passed, $FAIL failed ==="
if [ "$FAIL" -gt 0 ]; then
  echo "SMOKE TESTS FAILED"
  exit 1
fi
echo "SMOKE TESTS PASSED"
exit 0
