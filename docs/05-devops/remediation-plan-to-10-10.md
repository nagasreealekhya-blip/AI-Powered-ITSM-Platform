# Remediation Plan: 7.5 → 10.0 Overall Score

**Project:** AI-Powered IT Service Management & Incident Resolution Platform  
**Baseline:** `docs/08-audit/quality-scorecard.md` — honest self-audit scored **7.5 / 10**, release NOT ready  
**Target:** Genuine **10.0 / 10** — every category ≥ 9.0, none below 8.0, overall ≥ 9.5  
**Status:** In progress

---

## Release Gate (all must pass before declaring 10/10)

| Gate | Threshold | Status |
|------|-----------|--------|
| Overall score | ≥ 9.5 | — |
| Every category | ≥ 9.0 | — |
| No category below | 8.0 | — |
| Every scorecard evidence item | ✅ verified + artifact in repo | — |
| P1/P2 defects | 0 | — |
| P0 acceptance criteria in E2E | 100% passing | — |
| CI/CD pipeline green + artifacts archived | — | — |

---

## Progress Log

### ✅ COMPLETED

**Category 1 — Engineering Quality:**
- Fixed broken migration template literals (56 `deletedAt: null` type errors removed)
- Fixed 2 web JSX errors (Edit.tsx fragment wrapper, Page.tsx CardHeader close)
- Added missing dependencies: `@nestjs/throttler`, `joi`, `@nestjs/axios`, `axios`, `@types/passport-local`, `class-variance-authority`, `@radix-ui/react-slot`, `@radix-ui/react-label`, `@vitest/coverage-v8`
- Fixed ~40 wrong import paths (`../` → `../../` for module subdirectory files)
- Fixed web tsconfig: added `skipLibCheck`, `composite: true`, `vite-env.d.ts`
- Fixed web TS errors: unused imports, wrong lucide-react exports, missing `Label`/`Badge`/`CardDescription` exports, `import.meta.env`, `destructive`→`error` variant, `global` declaration in tests
- **API `tsc --noEmit`: PASSES** (0 errors)
- **Web `tsc --noEmit`: PASSES** (0 errors)

**Category 4 — Testing & QA:**
- Web unit tests RUN (vitest) — JUnit report at `apps/web/.vitest/junit/output.xml` — tests pass
- API unit tests: **16/16 passing** (auth.service.spec + incidents.service.spec)
- Coverage: API ~10.5% (need ≥70%), Web ~4% (need ≥60%) — significantly more unit tests needed

### 🔄 IN PROGRESS

**Category 4 — Testing & QA:**
- Need API coverage ≥70% (currently ~10.5%) — add unit tests for all modules
- Need Web coverage ≥60% (currently ~4%) — add unit tests for all pages/components
- Need E2E (Playwright) run — ticket lifecycle P0 acceptance criteria
- Need load test (k6) report — 500 concurrent, p95 < 500ms
- Need security scan artifacts (Snyk, Trivy, ZAP) — 0 critical/high
- Need a11y audit report (axe-core, WCAG AA 0 violations)
- Need AI eval results (accuracy ≥85%, Brier < 0.2)

**Category 2 — Production Readiness:**
- TLS/HSTS verification
- Security headers verification
- gitleaks scan on git history
- MFA enforcement scope tests

**Category 3 — Features & Functionality:**
- Chatbot LLM integration (currently `AI_ENABLE_LLM=false`)
- KB article generation endpoint
- E2E against live DB

**Category 5 — UI/UX Quality:**
- Responsive device testing
- Dark mode verification
- Mobile ticket submission E2E
- Keyboard navigation audit
- Screen reader testing

**Category 6 — AI Capabilities:**
- Publish Brier score < 0.2
- AI fallback/circuit breaker test

**Category 7 — Portfolio Credibility:**
- Reorganize git history into logical conventional commits
- Verify demo video/script

**Category 8 — Release Confidence:**
- CI green with badges
- Staging auto-deploy + smoke test
- Production approval gate
- Rollback drill (< 5 min RTO)
- Monitoring data flow verification
- Synthetic monitoring scheduled
- Release evidence archived

---

## Gap Analysis by Category

### Cat 1 — Engineering Quality (8 → 10)
| # | Gap | Action | Evidence Artifact |
|---|-----|--------|-------------------|
| 1.5 | Type safety compiled | ✅ tsc --noEmit passes on API + Web | Clean tsc output; CI step |
| 1.9 | Secrets verified | gitleaks scan; no secrets in git | Clean gitleaks report |
| — | npm audit vulns | Remediate or document accepted-risk | Snyk/Trivy report |

### Cat 2 — Production Readiness (7 → 10)
| # | Gap | Action | Evidence Artifact |
|---|-----|--------|-------------------|
| 2.1 | TLS/HSTS verified | Validate nginx TLS 1.2+ + HSTS | Header test capture |
| 2.6 | Security headers | Confirm CSP, X-Frame-Options | Header test capture |
| 2.7 | Dep/container scan | Run Trivy + Snyk; 0 critical/high | Trivy/Snyk SARIF/JSON |
| 2.10 | Secrets scan | gitleaks scan on full history | Clean gitleaks report |
| 2.4 | MFA enforcement | Auth integration tests covering MFA | Test results |

### Cat 3 — Features & Functionality (8 → 10)
| # | Gap | Action | Evidence Artifact |
|---|-----|--------|-------------------|
| 3.8 | Chatbot LLM | Enable live LLM integration | Chatbot E2E |
| — | KB article gen | Implement `generateArticleFromTicket` | KB service tests |
| — | E2E live DB | Execute ticket lifecycle E2E | Playwright results |

### Cat 4 — Testing & QA (7 → 10)
| # | Gap | Action | Evidence Artifact |
|---|-----|--------|-------------------|
| 4.1 | Unit coverage | Add tests to reach ≥70%/60% | Coverage HTML/XML |
| 4.2 | Integration tests | Run all Supertest suites | All integration passing |
| 4.3 | E2E tests | Run Playwright ticket-lifecycle | E2E HTML/JUnit report |
| 4.4 | Load test | Run k6 (500 concurrent) | load-test-report.md |
| 4.5 | Security scan | SAST + DAST + dep + container | Scan reports committed |
| 4.6 | Accessibility | axe-core audit; WCAG AA, 0 violations | accessibility-audit-report.md |
| 4.7 | AI eval | Run eval harness; accuracy ≥85%, Brier <0.2 | Eval results |
| 4.8 | DoD per feature | Apply DoD checklist; sign-off | DoD per feature |
| 4.9 | Zero P1/P2 | Defect triage evidence | Defect log + triage |
| 4.10 | Test reports | CI uploads JUnit/HTML/coverage | CI artifacts visible |

### Cat 5 — UI/UX Quality (7 → 10)
| # | Gap | Action | Evidence Artifact |
|---|-----|--------|-------------------|
| 5.1 | Responsive tested | Test 320px–4K breakpoints | Responsive screenshots |
| 5.2 | WCAG AA verified | axe-core audit (0 violations) | Accessibility audit report |
| 5.4 | Dark mode | Verify dark mode toggle E2E | Dark-mode screenshots |
| 5.6 | Mobile ticket | Mobile E2E ticket create + status | Mobile test results |
| 5.7 | Keyboard nav | Keyboard-only navigation test | Keyboard nav audit |
| 5.8 | Screen reader | ARIA + screen-reader verification | Screen-reader test notes |

### Cat 6 — AI Capabilities (8 → 10)
| # | Gap | Action | Evidence Artifact |
|---|-----|--------|-------------------|
| 6.5 | LLM chatbot | Enable real LLM integration | Chatbot E2E with live responses |
| 6.6 | KB gen | Implement AI-assisted KB article generation | KB service + endpoint |
| 6.8 | Brier score | Run calibration; publish Brier score | Eval results showing Brier < 0.2 |
| 6.10 | AI fallback | Test AI-service-down → manual triage | Fallback test evidence |

### Cat 7 — Portfolio Credibility (8 → 10)
| # | Gap | Action | Evidence Artifact |
|---|-----|--------|-------------------|
| 7.10 | Git history | Reorganize into conventional commits | Clean incremental git log |
| 7.5 | Demo video | Produce/verify E2E demo script + recording | docs/07-documentation/demo/ |

### Cat 8 — Release Confidence (7 → 10)
| # | Gap | Action | Evidence Artifact |
|---|-----|--------|-------------------|
| 8.1 | CI/CD passing | Get CI green; add badges; archive artifacts | CI badge + workflow evidence |
| 8.2 | Staging deploy | Deploy to staging on main merge; smoke test | Staging deploy logs + smoke results |
| 8.3 | Production gate | Run production CD with manual approval | Production deploy evidence |
| 8.4 | Rollback | Execute rollback drill (< 5 min RTO) | Rollback test log |
| 8.5 | Monitoring | Confirm Prometheus/Grafana/Loki/Jaeger data | Dashboard screenshots with live data |
| 8.6 | Logging | Verify correlationId in logs + traces | Log/trace samples |
| 8.9 | Synthetic monitoring | Schedule heartbeat script; uptime SLA 99.9% | Synthetic config + uptime report |
| 8.10 | Release evidence | Archive deploy logs, smoke tests, rollback tested | Release evidence folder |

---

## Execution Roadmap (Suggested 4 Sprints)

| Sprint | Focus | Exit Criteria |
|--------|-------|---------------|
| **Sprint A — Verification** | Run every test, scan, lint, tsc; convert `?`/`◐` to evidence or file issues | All code compiles; all scans clean; test reports generated |
| **Sprint B — Testing & Evidence** | Fix failing tests; reach coverage thresholds; run E2E + load + a11y; publish reports | Coverage ≥70%/60%; E2E green; load report; a11y 0 violations |
| **Sprint C — AI Live** | Enable LLM chatbot + KB generation; publish AI eval metrics (accuracy ≥85%, Brier <0.2) | Live AI features working; eval report committed |
| **Sprint D — Release Confidence** | CI green with badges; staging deploy + smoke; rollback drill; monitoring verified; git history cleaned | Release gate passed: all categories ≥9.0, overall ≥9.5 |

---

## Sign-off

| Role | Name | Date | Signature |
|------|------|------|-----------|
| Engineering Lead | | | |
| Product Owner | | | |
| QA Lead | | | |
