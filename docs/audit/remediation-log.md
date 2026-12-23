# Remediation Log

## Stage A — baseline

No application code was changed. Reports were generated from repository inspection and executed baseline checks.

| Finding | Stage A disposition | Proposed Stage B direction |
|---|---|---|
| S-01 / B-01 invalid callback mutates order | Confirmed from control flow; no attack sent | Add tests for invalid hash, unknown order and amount mismatch; mutate only after valid signature and stored-order validation. |
| S-02 / B-02 payment/entitlement non-atomic | Confirmed from separate calls | Use a DB transaction/state machine or recoverable idempotent entitlement operation. |
| S-03/S-04 distributed controls | Confirmed by in-memory implementations and Vercel runtime | Use durable/shared storage or platform-aware controls; define idempotency ownership semantics. |
| S-05 VNPay endpoint fallback | Confirmed from production config | Require explicit production endpoint and reject sandbox URL in production. |
| B-05 unknown VIP plan | Confirmed from source fallback | Reject unsupported plan; preserve documented prices only. |
| Tests fail | Executed and captured | Isolate test DB/users, repair stale frontend mocks/selectors, and add real browser path where dependencies permit. |
| Music local-only behavior | Confirmed from IndexedDB implementation and missing backend model/routes | Ask product owner before changing persistence/ownership requirements. |
| Bundle modulepreloads | Measured | Profile route waterfall first, then narrow preload/chunk loading if confirmed beneficial. |
| Environment/PII examples | Confirmed potential data in tracked example | Verify whether values are intentional/public before redacting/rotating; do not publish them in reports. |
| Docker compose runtime | Image builds/config passed, stack not started | Start under isolated project/ports and temporary volume before runtime checks. |

## Stage B — partial, in progress

- Invalid VNPay signatures now return before any payment DB update. Added `vnpayCallbackSecurity.test.ts`; the focused test passes.
- Production VNPay URL no longer defaults to sandbox. If any merchant setting is present, all of `VNP_TMN_CODE`, `VNP_HASH_SECRET`, and `VNP_URL` must be present; production URL must use HTTPS and must not be a sandbox host.
- IPN returns a non-success merchant code for unknown orders and amount mismatches; valid failed-payment callbacks remain acknowledged as processed.
- VIP checkout now rejects unknown plan identifiers instead of silently using monthly price.
- `npm run build:backend` passed after these changes.
- Full backend test run was attempted and failed 12 tests (101 passed). PostgreSQL at `localhost:5432` is unavailable; failures include DB connection timeouts. No DB container or persistent volume was started.

At the time of the initial Stage B pass, atomic payment/entitlement handling, a disposable PostgreSQL test environment, controller/IPN regression tests, and final suite rerun remained open. The atomicity change and targeted regression coverage are recorded below. No production deployment or live payment was performed.

### Stage B update — VNPay remediation

- Completed the payment/entitlement atomicity fix: callback handling now uses a PostgreSQL transaction and locks the payment row with `FOR UPDATE`. A verified VIP payment and its user-role/expiry updates commit together. Replayed callbacks do not extend VIP twice; an unsuccessful callback cannot downgrade a successful order.
- Added a regression test covering invalid signatures plus successful callback replay/atomic entitlement behavior.
- Production payment URL configuration now fails closed: no sandbox URL fallback, the configured endpoint must be HTTPS and non-sandbox, and the configured return URL must be public HTTPS.
- Kept unsupported VIP plans as HTTP 400 and mapped invalid hash, unknown order, and amount mismatch to distinct VNPay IPN acknowledgement codes.
- Verification: backend build and backend TypeScript lint passed; targeted VNPay/security tests passed 17/17. The full backend run completed with 100 passed and 13 failed; 12 failures were blocked by unavailable PostgreSQL at `localhost:5432`, and one source assertion expected the former amount-comparison variable name (renamed back afterward). The targeted rerun confirms that assertion now passes. Full suite has not yet been rerun after that correction.
- No production deployment or live payment was performed. Full database-backed verification remains open until an isolated PostgreSQL test database is available.

### Backend suite rerun — 2026-12-22

- Started Docker Desktop; the local `kietfolio-db` container became healthy and accepted PostgreSQL connections.
- Reworked the configured-admin-email registration test so it checks the role determination rule without inserting an email that already exists in the local DB.
- `npm run test:backend` passed: 12 files, 114 tests.

### Platform-wide revalidation � 2026-12-22

- Fixed the stale frontend test expectations for offline authentication/admin behavior and replaced relative-URL Node fetch assumptions with explicit API mocks. Moved the loader callback-ref write into an effect to clear the lint warning.
- Re-ran `npm run lint` and `npm run build`: both passed. `npm audit --audit-level=low` reports zero advisories after the safe parse5/entities update.
- Added Compose loopback-only PostgreSQL host binding and updated the tracked production env example so VNPay is disabled until actual production keys and endpoint are configured.
- Docker PostgreSQL migration status is up to date; local data volume was preserved.
- A broad test run during image build contention had 233 passes and 3 UI timeouts. After the build completed, the uncontended full rerun passed: frontend 236/236 and backend 117/117.
