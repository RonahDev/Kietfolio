# Architecture Audit — Stage A

## Architecture map

- **Frontend:** `apps/frontend`, React + TypeScript + Vite. Feature slices cover portfolio, auth, projects/contact/guestbook, admin, cinema, music, payment, VIP, chatbot, and whale/Three.js scenes. App-level lazy imports exist for cinema, music, admin and dialogs.
- **Backend:** `apps/backend`, Express + TypeScript. `app.ts` applies overload protection, compression, request context, Helmet, CORS, cookies, parsers, rate limits, in-memory idempotency and routes. Route handlers call controllers/services. Public SQL-heavy services use `pg`; admin and auth/session paths use Prisma.
- **Shared types:** `packages/shared-types` compiles a separate TypeScript package.
- **Data:** PostgreSQL schema is `apps/backend/prisma/schema.prisma`; a separate legacy SQL migration/seed tree remains under `database/`. Models cover users/RBAC/sessions, cinema, payments, portfolio, analytics and logs. No music or playlist model exists.
- **Deployment:** Vercel Express function `api/index.ts` serves the API and Vite output; Neon environment integration supplies PostgreSQL. Docker uses Node 24 multi-stage images, PostgreSQL, Nginx, Caddy and persistent volumes.
- **External integrations:** Firebase identity verification, Gemini chat, TMDB/KKPhim cinema metadata/stream references, iTunes/music catalog and browser media playback.

## Findings

| ID | Finding | Evidence / impact |
|---|---|---|
| A-01 | Two DB access abstractions | `pg` pool and Prisma are both instantiated and used. Transaction boundaries and error/fallback semantics can diverge. |
| A-02 | Two migration authorities | Prisma migrations and `database/migrations/*.sql` coexist; docs describe manual SQL while Docker runtime uses Prisma. Risk of schema drift. |
| A-03 | Music is client-local | Music/imports/playlists use IndexedDB and external catalog calls; no backend route/model/admin music module. Data is browser/device scoped. |
| A-04 | Vercel-specific lifecycle | In-memory caches, rate limiters, idempotency and scheduler state are isolate-local and ephemeral. They cannot be assumed global or durable. |
| A-05 | CI/runtime mismatch | GitHub workflow selects Node 22 while production Docker/Vercel is Node 24. CI and deployed runtime may differ. |
| A-06 | Pages deployment steps tolerate failures | `continue-on-error: true` is present on Pages setup/upload/deploy; workflow can report success despite Pages publication failing, although test job is required first. |
| A-07 | Test names overstate browser coverage | Existing `*E2E*`/“comprehensive” tests run under Vitest/jsdom; no Playwright/browser dependency or browser binary was found. |
| A-08 | No dedicated layering enforcement | Feature boundaries are present, but no evidence of dependency-cycle/layer checks. No circular dependency was proven in this pass. |

## Inventory evidence

Repository contains 108 frontend TSX files and 75 backend TS files in the counted source inventory; 50 test files were found. Admin routes cover movies/episodes, taxonomies, users, analytics, system settings and sync. Portfolio uses both static frontend data and API-backed projects. Cinema has DB models and ingestion services. Music has browser-only persistence.

## Not established

No dead-code/cycle analyzer was installed. An exhaustive import graph, domain-by-domain query plan review, and every controller’s behavior were not established in Stage A.
