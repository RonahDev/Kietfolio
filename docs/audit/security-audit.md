# Security Audit — Stage A

## Scope and method

Static review of auth/session/CSRF/RBAC/rate-limit/payment/API/config paths, existing security tests, dependency audit, and secret-pattern checks. No exploit traffic was sent to production or external providers. No live third-party API was attacked. No secret values are included in this report.

## Findings

| ID | Severity | Finding and evidence |
|---|---|---|
| S-01 | High | VNPay payment callback state integrity: `verifyReturn` computes `isValid`, but the non-success branch updates payment status to `failed` by order ID without requiring a valid hash. A forged callback can potentially deny service for a known order. |
| S-02 | High | Payment/VIP atomicity: payment is marked successful before `AuthService.upgradeToVip` runs, in a separate operation. A failure after payment update can leave paid access ungranted; replay is then suppressed by the success state. |
| S-03 | High | Distributed abuse controls are process-local. `express-rate-limit` defaults and idempotency `Map` are not shared across Vercel instances. Login attempts can be spread across instances; `LoginAttempt` model is not used by auth service. |
| S-04 | Medium | Idempotency is optional and in-memory. Replays across instances are not protected; cache keys are method/path/client-supplied key and do not bind the response to authenticated user. If a key is reused across principals in one isolate, response replay could cross account context. |
| S-05 | Medium | Production `VNP_URL` falls back to the Sandbox endpoint and is not included in production required-variable validation. Adding live credentials without setting the URL can direct the integration to sandbox. |
| S-06 | Medium | Password reset is not implemented in the inspected auth routes; account recovery policy is absent. This is a capability gap, not an exploitable reset flow. |
| S-07 | Medium | `GET /api/telemetry/errors` uses `sessionAuth` but no route-level permission guard; any session role admitted by session middleware may read logs. Review whether this matches intended least privilege. |
| S-08 | Low/Review | Tracked `.env.production.example` contains a Firebase web API key/config and personal payment/contact-like values. Firebase browser keys are not server secrets, but their API/referrer restrictions and the personal data should be confirmed. Secret scanner binaries were unavailable; no full Git-history secret scan was performed. |
| S-09 | Low | Production runtime validates JWT/session secrets, but source retains development fallback literals and examples. Review that production variables remain mandatory and no staging deployment accidentally uses development mode. |

## Controls observed

- bcrypt password hashing; JWT signature verification and live DB role/status lookup.
- Admin paths use server-side session auth, CSRF checks and permission middleware in the admin router.
- Session IDs are generated from cryptographic randomness (schema comment and controller inspection); session expiry/revocation is DB-backed.
- Zod validation exists for auth/payment request payloads; SQL calls inspected use parameters in sampled services.
- Helmet and explicit CORS origin configuration are installed. JSON body limit is 1 MB.
- VNPay HMAC-SHA512 comparison uses timing-safe equality and checks stored amount before successful state change.
- `npm audit` returned zero known advisories at audit time.

## Coverage limits

Existing “pentest/security” tests are unit/integration tests, not an independent security assessment. No Semgrep/gitleaks/Trivy/DAST tool was present. XSS/SSRF/file-upload/path-traversal classes were not comprehensively proven absent. No tests attacked third-party providers.

## Stage B payment fixes

- S-01 is remediated: invalid VNPay signatures return before payment storage access. Database callbacks lock the payment row, verify the stored amount, and commit payment status and VIP entitlement updates in one transaction. Concurrent callback replay is idempotent.
- S-05 is remediated: production has no sandbox endpoint fallback; a configured VNPay endpoint must be HTTPS and non-sandbox, and its return URL must be public HTTPS.
- IPN distinguishes checksum failure, unknown order, amount mismatch, and processing failure. Unsupported VIP plans are rejected by the checkout controller.
- Targeted static-security and callback regression tests passed (17/17). PostgreSQL-backed tests remain unverified because local PostgreSQL was unavailable. S-02 through S-04 remain open as described above.
- Correction: S-02 (payment/VIP transaction atomicity) is also remediated in Stage B. S-03 and S-04 remain open because their rate-limit/idempotency state is still process-local.

## Revalidation update � 2026-12-22

- The repo-level dependency audit initially identified a high severity `parse5` advisory. `npm audit fix` updated `parse5` to 8.1.1 and its `entities` dependency to 9.0.0; `npm audit --audit-level=low` now reports zero vulnerabilities. Docker backend install also reported zero vulnerabilities.
- No claim is made that application vulnerabilities are exhausted: rate limiting/idempotency state remains process-local, and independent DAST, secret-history, and container image scanning were not run.
