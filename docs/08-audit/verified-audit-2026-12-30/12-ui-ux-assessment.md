# 12 — UI / UX Assessment

**Limitation:** No browser session or visual audit was possible (stack cannot start: broken
env/Docker/config and auth). Findings are from static source review, unit test execution, and
TypeScript compilation. Visual/a11y claims beyond the unit axe tests are unverified.

## 1. Application structure

- React 18 + TypeScript + Vite 8 + Tailwind + TanStack Query + React Router.
- Pages under `apps/web/src/pages/`: auth (login/register/MFA?), dashboard, incidents, problems,
  changes, catalog, kb, analytics, notifications, chatbot, admin, settings.
- Components: layout/navigation, incident components, UI primitives, dashboard widgets,
  accessibility-oriented components.
- Client: `src/lib/api.ts` fetch wrapper with `credentials: "include"`, JSON headers, error
  normalization, global 401 redirect to `/login` and `localStorage` cleanup.
- Auth context: `src/lib/auth.tsx` calls `/auth/login`, `/auth/me`, `/auth/logout`, `/auth/refresh`
  (verify details); relies on HttpOnly cookies.

## 2. Verified blocking issues

1. **TypeScript build fails (5 errors)** — `src/pages/changes/Page.tsx:184` (`ShieldAlert` not
   imported), `src/pages/kb/Page.tsx:57,67` (`setError` undefined — missing useState),
   `src/pages/notifications/Page.tsx:122,162` (`Card` not imported). `npm run build` (`tsc &&
   vite build`) fails, so no production frontend can be produced (DEF-017).
2. **Login/protected flows cannot work end-to-end** — frontend sends cookies; backend `JwtStrategy`
   reads bearer only (DEF-002), drops tenantId/permissions (DEF-001). `/auth/me` returns 401 →
   `api.ts` redirects every page to `/login`; after login, protected pages will bounce to login.
   Refresh endpoint expects `refreshToken` in body, which the frontend never has.
3. **Role/UI mismatch** — frontend may rely on user role/permission fields that `/auth/me`
   returns only via backend user shape; with permissions/tenant broken, role-specific views
   (admin, approvals) will fail or behave incorrectly. Exact `/auth/me` response shape must be
   verified after auth fix.
4. **Nginx proxy drops `/api`** — deployed web app cannot reach API through same-origin proxy
   (DEF-007).
5. **Web container Node 18 / appuser issues** — cannot build/run container (DEF-007).

## 3. UX observations (static)

- **Positive:** consistent page/component structure; dedicated mobile ticket spec
  (`tests/e2e/mobile-ticket.spec.ts`) and responsive Tailwind classes; accessibility tests
  (`accessibility.test.tsx`, `accessibility-components.test.tsx`) and dark-mode test exist and
  pass in vitest/jsdom (24/24 unit tests). Loading/error/empty states appear in several pages
  (verify coverage systematically after build works).
- **Error handling:** `api.ts` redirects to `/login` on any 401 without preserving intended
  destination (`returnTo`), so deep links are lost. Non-401 errors are surfaced via per-page
  state inconsistently; no global toast boundary verified.
- **Forms:** Auth and ticket forms rely on client validation plus backend ValidationPipe; exact
  accessible error announcements (aria-live, `aria-invalid`, focus management) unverified in
  browser; jsdom axe tests only cover limited components.
- **Accessibility:** jsdom axe tests are a good start but cannot validate color contrast/rendering;
  no Playwright + axe browser audit executed; no keyboard/screen-reader manual verification
  recorded.
- **Chatbot UI:** exists but backend is keyword/fallback without RAG; UI must clearly indicate AI
  limitations/confidence/fallback state (verify `fallback`/`requiresConfirmation` displayed).
- **Tests:** 6 unit files/24 tests pass; 3 Playwright E2E specs exist but cannot run until stack
  works; no visual regression tests; no error-boundary test verified.
- **Performance:** no bundle analysis, code-splitting verification, or Lighthouse run; Vite build
  currently failing so no bundle metrics exist.
- **i18n / theming:** dark mode tested; no internationalization; date/time formatting via dayjs
  (verify locale/timezone consistency).

## 4. Recommended remediation

1. Fix the 5 TS errors and run `tsc --noEmit && vite build` in CI as a required gate.
2. Align frontend/backend auth (cookie flow or bearer), preserve deep-link return path on 401,
   implement silent refresh properly, surface logout errors.
3. Verify `/auth/me` contract and role/permission-gated navigation against real API; add tests for
   each role's visible routes.
4. Add global toast/error boundary + consistent loading skeletons/empty states; audit each page.
5. Run Playwright E2E for all 3 specs after stack fixes; add browser-level axe checks, keyboard
   navigation checks, and Lighthouse budget.
6. Display AI fallback/confidence/citation state accurately in chatbot/KB UI; avoid presenting
   rule-based output as generated AI.
7. Add visual regression baseline (optional) and responsive verification for mobile spec.

## 5. Acceptance criteria & evidence

- `tsc --noEmit` clean and `vite build` succeeds; bundle sizes recorded.
- Playwright login → dashboard → ticket create/update flow passes through real API with cookie
  auth; 401 redirect preserves return URL.
- Browser axe scan passes WCAG AA checks on core pages; keyboard-only smoke test recorded.
- Role-based navigation verified for requester/technician/manager/admin; AI fallback state
  visibly disclosed.
- No page relies on missing imports/undefined state; error boundary catches render errors.

## 6. Score for UI/UX dimension: 3 / 10 (static)

Reasonable component/page scaffolding and passing unit tests are real positives, but the app
cannot build or authenticate in a browser today; UX claims (accessible, responsive, complete)
are not verified end-to-end and deep-link/error handling gaps remain.
