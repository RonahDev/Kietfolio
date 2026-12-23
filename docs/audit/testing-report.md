# Testing Report — Stage A Baseline

## Executed

| Command | Result |
|---|---|
| `npm test` | Failed: frontend 226 passed / 10 failed; 39 files with 4 failing files. Root command stops before backend because it uses `&&`. |
| `npm run test:backend` | Failed: 111 passed / 1 failed across 11 files. Fixed configured-admin email test received duplicate-email error. |
| `npm run lint` | Exit 0. Frontend oxlint emits one warning: ref read during render in `PageIntroLoader.tsx:35`. Backend `tsc --noEmit` passes. |
| `npm run build` | Passed (shared types, backend, frontend). |
| `npm audit --json` | 0 info/low/moderate/high/critical advisories. |
| `docker compose config --quiet` | Passed with dummy audit-only environment values; fails without required Compose variables. |
| `docker compose build` | Passed for `kietfolio-backend` and `kietfolio-frontend`, Node 24 builder/runtime. |

## Frontend failing cases

- `allFeaturesComprehensive.test.tsx`: AuthContext remains `guest` instead of expected tester identity.
- `vipRecharge10Cases.test.tsx`: two selectors for promo/demo controls do not match rendered UI.
- `AuthContext.test.tsx`: two sign-in/registration cases fail to establish expected user.
- `adminService.test.ts`: five cases fail because Node test environment cannot parse relative `/api/auth/admin-login` URL; another mocked 405 case throws unexpectedly.

## Backend failing case

- `auth.test.ts`: fixed address `kiet.maianh@gmail.com` already exists, causing registration test to fail with duplicate email. Test uses DB-backed service and lacks isolated fixture/cleanup.

## Coverage gaps

- No Playwright/browser package or browser binary. Files labelled E2E use Vitest/jsdom.
- No axe/pa11y accessibility runner, Lighthouse, load-test tool, Semgrep, Trivy or gitleaks binary found.
- No isolated disposable PostgreSQL integration run, VNPAY SIT, authorized media playback E2E, or desktop/tablet/mobile browser pass.
- Do not interpret the large number of passing test cases as proof every production flow works; regression suite currently fails.

## Stage B verification update

- `npm run build:backend`: passed.
- `npm run lint:backend`: passed.
- `npm --prefix apps/backend exec vitest -- run src/test/securityAudit10Cases.test.ts src/test/vnpayCallbackSecurity.test.ts`: passed, 17/17 tests.
- Full `npm run test:backend`: completed with 100 passed and 13 failed. Twelve failures were caused by PostgreSQL being unavailable at `localhost:5432`. One source assertion expected the old amount-comparison identifier; that identifier was restored and the targeted rerun now passes. The full suite has not been rerun after this correction.
- No live VNPAY/SIT call, production mutation, or production deployment was performed.

## Backend suite rerun with PostgreSQL available — 2026-12-22

- PostgreSQL local container `kietfolio-db` reported healthy and `pg_isready` accepted connections.
- `npm run test:backend`: passed, 12 test files and 114 tests.
- Fixed the admin-email registration test to assert the registration role policy without attempting to insert a configured admin address already present in the database.

## Full suite and dependency revalidation � 2026-12-22

- `npm audit --audit-level=low`: passed, 0 vulnerabilities after updating `parse5` to 8.1.1 and `entities` to 9.0.0.
- `npm run lint`: passed with no warnings.
- `npm run build`: passed for shared types, backend, and frontend. The frontend build emitted separate lazy-loaded chunks; largest emitted assets are the Three.js and player chunks (about 572 KB and 577 KB uncompressed).
- `docker compose --env-file .env.production.example config --quiet`: passed. Docker backend and frontend image rebuild completed successfully. Both Docker `npm ci` stages reported 0 vulnerabilities; Prisma Client 6.12.0 generated successfully.
- PostgreSQL Docker container `kietfolio-db-1` is healthy at `127.0.0.1:5434`; `pg_isready` passes and Prisma reports the single migration applied / schema up to date. The existing persistent volume was retained.
- A first full `npm test` overlapped with Docker image builds and had 233 passes / 3 frontend timeouts. After the Docker build completed, an uncontended rerun passed: frontend 39 files / 236 tests and backend 13 files / 117 tests.
- No Playwright browser journeys, external provider calls, production mutations, load tests, or production DB operations were executed.
