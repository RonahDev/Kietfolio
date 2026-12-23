# Stage A â€” Executive Summary

**Scope:** read-only baseline audit of the repository at `c8f11fc`. No application code was modified. The audit used source inspection, existing tests, lint, builds, dependency audit, and Docker image builds. It did not probe production APIs or third-party services.

## Current shape

Kietfolio is a React/Vite portfolio and media client, an Express/TypeScript API, a PostgreSQL database accessed through both `pg` and Prisma, and two deployment paths: Vercel/Neon and Docker/Caddy. Cinema has DB-backed admin routes and ingestion from external providers. Music is implemented as a browser feature using IndexedDB and external catalogs; there is no backend music/playlist API or Prisma music model.

## Baseline results

- `npm run build`: passed.
- `npm run lint`: passed with one React refs warning in `PageIntroLoader.tsx`.
- `npm test`: 226 passed, 10 failed across 39 frontend test files; backend suite was skipped by the root `&&` chain after frontend failure.
- `npm run test:backend`: 111 passed, 1 failed across 11 files. The failing test attempts to register a fixed email and receives a duplicate-email response, indicating test data is not isolated from existing database state.
- `npm audit`: 0 vulnerabilities at audit time.
- `docker compose config --quiet`: passed with explicit dummy audit values; without them it fails because Compose requires production-like variables.
- `docker compose build`: passed for frontend and backend using Node 24 images.
- Browser automation, Lighthouse, axe, gitleaks, Trivy and Semgrep executables/dependencies were unavailable. No LCP/INP/CLS or interactive viewport measurements were collected.

## Highest-priority findings

1. VNPay production configuration defaults `VNP_URL` to the sandbox endpoint even in production and does not require an explicit production endpoint.
2. An invalid VNPay callback can still update a matching payment record to `failed`; the public return/IPN path needs stronger state-integrity checks.
3. Payment success persistence and VIP activation are separate operations, so a failure between them can leave a paid order without its entitlement.
4. Rate limiting and idempotency state are process-local; they do not provide consistent cross-instance protection on Vercel. `LoginAttempt` exists in schema but is not used by auth service.
5. Ten frontend tests and one backend test fail at baseline; the suite is not a reliable release gate.
6. Music playlists/imports persist in browser IndexedDB, not PostgreSQL, and are not managed by the backend admin API.
7. Initial HTML module-preloads charts and Three.js. Built JS/CSS assets total 3.32 MB raw and about 0.92 MB gzip; real-world vitals remain unmeasured.

## Score

Preliminary evidence-based score: **52/100**. See `system-health-scorecard.md`. This is not a certification: full browser, dependency supply-chain, production-like DB, and penetration testing were unavailable or intentionally not performed.

## Stage A disposition

The repository is buildable and Docker images build. Production readiness remains conditional on payment callback/state fixes, distributed abuse controls, fixing/isolating failing tests, confirming public media/legal/provider requirements, and measuring browser performance/accessibility. Do not run live payment tests or destructive tests against production.

## Stage B / local production-artifact revalidation — 2026-12-22

- The test failures listed above were repaired or updated to assert current backend-enforced behavior. The full suite now passes: frontend 39 files / 236 tests and backend 13 files / 117 tests.
- `npm run lint` and `npm run build` pass; the PageIntroLoader ref warning was removed. `npm audit --audit-level=low` reports zero vulnerabilities after the parse5/entities update.
- VNPay callback state mutation and payment/VIP atomicity fixes are covered by backend tests; production endpoint configuration now fails closed. No live or staging payment was attempted.
- Docker PostgreSQL is healthy on localhost port 5434, with its existing persistent volume retained; the Prisma migration is applied and schema is up to date. Node 24 backend/frontend image builds and Compose config validation pass.
- The baseline score of 52/100 is superseded for the current local source state by the 64/100 evidence update in `system-health-scorecard.md`. Browser, DAST, distributed-control, backup/restore, and real latency/accessibility evidence are still absent; this is not a production certification.
