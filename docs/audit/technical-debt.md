# Technical Debt — Stage A

| ID | Debt | Impact |
|---|---|---|
| T-01 | pg and Prisma coexist | Duplicated data-access patterns and inconsistent transaction/fallback semantics. |
| T-02 | SQL migration tree and Prisma migration tree coexist | Unclear single source of truth; deployment and local docs differ. |
| T-03 | Music persistence is browser-only | No cross-device sync/account ownership/admin management. Product decision required before changing. |
| T-04 | Local-process caches/limits/scheduler/idempotency used in serverless architecture | Behavior differs between local singleton and Vercel isolates. |
| T-05 | Existing frontend/backend tests are partly stateful/selector-bound | Current baseline has 11 failing tests and is not a dependable release gate. |
| T-06 | Test harness lacks browser/axe/Lighthouse/load tooling | E2E, accessibility, visual and web-vitals claims are unverified. |
| T-07 | GitHub CI Node version differs from production Node | Possible runtime/toolchain drift. |
| T-08 | Example env file contains real-looking user/payment contact fields and public Firebase config | Example files can accidentally expose personal data and make public/private distinctions unclear. |
| T-09 | Single route startup preloads charts and Three.js | Large initial dependency transfer despite feature-level lazy imports. |
| T-10 | No documented production backup/restore drill or monitoring alert policy | Recovery and incident response are not demonstrated. |
| T-11 | Lint warning at PageIntroLoader ref access | Maintainability and possible render correctness concern; inspect before fixing. |

No repository-wide dead-code or circular-dependency scan was available; those remain unconfirmed rather than asserted.
