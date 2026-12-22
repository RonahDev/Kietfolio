# Production Readiness Checklist — Stage A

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
