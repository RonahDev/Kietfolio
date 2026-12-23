# Production Readiness Checklist â€” Stage A

## Build and delivery

- [x] Root TypeScript/production frontend build passed.
- [x] Docker frontend/backend images build with Node 24.
- [x] `npm audit` reports zero current known advisories.
- [ ] Test suite green (currently 10 frontend and 1 backend failures).
- [ ] CI uses the production Node version; Pages publish errors are not suppressed.
- [ ] Isolated full Compose runtime/health/shutdown/recovery validation.

## Security and data integrity

- [x] Server-side auth/session/RBAC/CSRF structures exist.
- [ ] Invalid VNPay callback cannot mutate payment state.
- [ ] Payment success and VIP entitlement are atomic/recoverable.
- [ ] Explicit, validated VNPay production URL; production SIT and callback verification.
- [ ] Shared/distributed auth rate limit and idempotency controls for Vercel.
- [ ] Least-privilege telemetry log permissions reviewed.
- [ ] Full secret and history scan using dedicated scanner; review tracked example PII/config.
- [ ] Backup retention and restore drill demonstrated.

## Product functionality

- [ ] Cinema CRUD, episode relations, visibility, media URLs and admin permissions verified against disposable DB/browser.
- [ ] Registration/login/roles/session/logout/expiry verified with isolated fixtures.
- [ ] Payment tested only with VNPay-approved test/production method; do not generate real charges without explicit approval.
- [ ] Decide whether Music IndexedDB-only persistence is intended; no backend playlist feature currently exists.
- [ ] Portfolio contact/navigation/external links verified in a browser.

## Performance/accessibility

- [ ] Browser LCP/INP/CLS/FCP/TTFB collected on representative desktop/mobile profiles.
- [ ] Route waterfall reviewed; startup preload of charts and Three.js assessed.
- [ ] Animation frame/memory lifecycle and reduced-motion checked on mobile/browser.
- [ ] Keyboard/focus/contrast/screen-reader/responsive checks run with browser and accessibility tooling.

## Current disposition

**Not fully production-ready.** Core build/deployment artifacts are healthy, but payment integrity, distributed controls, failing regression tests and unmeasured browser/accessibility behavior remain open. Stage A did not alter application code or test production destructively.

## Stage B local revalidation — 2026-12-22

- [x] Full frontend and backend test suites pass (236 + 117 tests).
- [x] Lint and production build pass.
- [x] Dependency audit reports zero current advisories.
- [x] Node 24 backend/frontend Docker images build; Compose configuration validates using the tracked example.
- [x] Local Docker PostgreSQL health and Prisma migration status verified; data volume retained and host binding limited to loopback.
- [x] Payment callback invalid-signature and atomic entitlement regression coverage passes; explicit production endpoint validation is in place.
- [ ] Isolated Compose application runtime, proxy TLS, shutdown, and recovery checks.
- [ ] Production/staging payment journey using authorized VNPay credentials; no merchant keys are available in this workspace.
- [ ] Shared/distributed auth rate limit and idempotency controls, backup/restore drill, secret-history/DAST scan, browser E2E/accessibility/CWV measurement.

**Current disposition:** builds, local database migration state, and automated unit/integration suites are verified. Production readiness remains conditional on the unchecked security, browser, operations, and provider-dependent items above.
