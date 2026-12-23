# System Health Scorecard â€” Stage A

This score reflects evidence available in the repository and baseline commands, not certification. **52/100**.

| Area | Score | Evidence |
|---|---:|---|
| Architecture (15) | 9 | Clear feature/route/module organization and shared types; deductions for dual DB abstractions, dual migration authorities, local-only music and isolate-local state. |
| Security (25) | 13 | bcrypt/JWT/session/CSRF/RBAC/Helmet and zero npm advisories; deductions for callback state mutation, non-atomic payment entitlement, process-local abuse controls, optional idempotency, possible overbroad telemetry access, incomplete secret-history tooling. |
| Business Logic (20) | 10 | Cinema/admin/payment domains are represented; payment edge cases identified; music server persistence absent; several ownership/concurrency/data integrity paths untested. |
| Testing (15) | 7 | 338 cases passed across frontend/backend baseline, but 11 fail; no actual browser E2E/axe/Lighthouse; no disposable production-like DB integration test. |
| Performance (15) | 8 | Build succeeds, feature chunks exist, Vercel pool is capped; 3.32 MB raw/0.92 MB gzip assets and startup modulepreloads remain; no vitals/load metrics. |
| UI/UX and Accessibility (10) | 5 | Premium animation system and some reduced-motion/semantic support exist; no viewport, keyboard, contrast or screen-reader validation. |
| **Total** | **52** | Evidence and limits documented above. |

Re-score after Stage B fixes and Stage C browser/security/performance verification.

## Stage B current-source snapshot — 2026-12-22

| Area | Score | Updated evidence / remaining gap |
|---|---:|---|
| Architecture (15) | 9 | Existing organization is intact; dual DB/migration authorities and browser-only music persistence remain. |
| Security (25) | 17 | VNPay invalid-signature mutation and transaction atomicity fixes, safer endpoint validation, zero npm advisories; distributed throttling/idempotency, full secret-history/DAST/container scans remain open. |
| Business Logic (20) | 13 | Full unit/integration suites pass and payment callback behavior is covered; broad Cinema ownership/concurrency and browser journeys remain unproven. |
| Testing (15) | 11 | Frontend 236/236 and backend 117/117 pass; no Playwright browser suite, axe, or production-like external-provider journey. |
| Performance (15) | 9 | Production builds pass and split feature chunks; largest generated Three.js/player chunks remain about 572/577 KB raw and no CWV/load measurements exist. |
| UI/UX and Accessibility (10) | 5 | Lint passes and reduced-motion support exists; keyboard, contrast, screen-reader, and mobile browser checks remain unexecuted. |
| **Current total** | **64/100** | Evidence-based local code/build score only; not a production certification. |

This replaces the 52/100 preliminary Stage A score for the current source state. The score does not imply that unavailable checks passed.
