# Repository Revalidation — 2026-12-24

## Scope and evidence

This review rechecked the current monorepo structure, Prisma schema and migrations, API startup, Docker Compose, Vercel build configuration, GitHub Actions, dependency advisories, and the existing frontend/backend test suites. It also made the contained changes listed below. It did not mutate production data, run live payment flows, or claim browser, load, accessibility, or penetration testing that was not performed.

The historical Stage A reports remain useful for their dated baseline. Their original feature inventory and failure counts do not describe the current source; this report is the current source snapshot.

## Current architecture map

- **Frontend:** React 19, TypeScript, and Vite in `apps/frontend`. Feature slices include portfolio, authentication, cinema, music, reading, payment, admin, and animation scenes. Cinema and other large modules are dynamically imported.
- **API:** Express and TypeScript in `apps/backend`, exposed through `api/index.ts` on Vercel and as a Node 24 container on Compose. Route modules delegate to services, Prisma, and a `pg` pool.
- **Database:** PostgreSQL 16. `apps/backend/prisma/schema.prisma` and `apps/backend/prisma/migrations/` are the canonical application schema and migration history. The schema includes accounts/RBAC, cinema, payment, music playlists, stories, chapters, and reading progress.
- **Media persistence:** Playlist metadata and provider track references are database-backed and owner-scoped. Imported audio blobs and some local library state remain in browser IndexedDB. External catalog media is not copied into the database.
- **Deployment:** Vercel builds the Vite frontend and Express API with Node 24 and Neon. The root Compose stack uses Nginx, Express, PostgreSQL, and Caddy. A one-shot `backend-migrate` service now applies migrations before the API starts.
- **Legacy database files:** `database/migrations/` and `database/init.sql` are retained snapshots and are not mounted by Compose. They are not a second migration path.

## Confirmed changes in this review

1. **Movie ingestion is transactional.** Genre/category creation, movie changes, relation writes, and episode/source work now execute in one Prisma transaction. Bulk inserts replace repeated genre/category upserts. A repeated sync no longer adds the exact same episode source URL again. Database failure enters the local fallback without attempting multiple database connections for every related record.
2. **Test isolation no longer depends on a local PostgreSQL server for the fallback case.** The outage path is simulated at the transaction boundary rather than allowing a test to wait on `localhost:5432`.
3. **Compose applies migrations once per `up` operation.** Migrations moved out of each API container startup into `backend-migrate`; API containers wait for the job to finish successfully.
4. **CI matches the production Node major.** GitHub Actions now uses Node 24. GitHub Pages setup, upload, and deployment failures are no longer suppressed with `continue-on-error`.
5. **Removed two unused and misleading VPS Dockerfiles.** They described Next.js/Fastify and Node 22, while the actual stack is React/Vite, Express, and Node 24. The VPS compatibility Compose entrypoint already includes the root stack.
6. **Clarified migration ownership.** Database docs now direct developers to Prisma and explicitly identify old SQL files as non-authoritative.

## Remaining architecture and production risks

| Priority | Finding | Impact / next decision |
|---|---|---|
| High | `pg` and Prisma both access PostgreSQL | The application has split data-access and transaction patterns. Keep Prisma as the migration authority; inventory raw SQL call sites and migrate by domain only when behavior and query plans are covered. Do not attempt a blind repository-wide rewrite. |
| High | Rate limiting, cache, idempotency, and the in-process movie scheduler use process memory | These controls and jobs are not shared across Vercel instances or durable across cold starts. Use a shared store or managed scheduled job before relying on them for global limits or guaranteed recurring sync. |
| High | Browser-level user journeys have not been executed | Vitest/jsdom coverage is not Playwright coverage. Authenticated playlist/reading, content admin, cinema playback, and payment flows still need browser verification in an isolated environment. |
| Medium | Frontend bundle and web vitals | The recent production build still emits large Three.js and player chunks. LCP/INP/CLS/TTFB were not measured; optimize only after route waterfall and representative device measurements. |
| Medium | Backup/restore and alerting evidence | No production restore drill, defined retention/RPO/RTO, or configured alert route was verified in this review. |
| Medium | Legacy SQL remains in the tree | It is documented as archival, but a later cleanup can move it into an explicit archive after confirming no external operational procedure depends on its paths. |
| Low | Some checked-in legacy documentation contains encoding damage and stale historical claims | The current report is UTF-8 and authoritative for this review. Historical reports should be converted/rewritten in a separate documentation pass to avoid broad binary-encoding churn. |

## Validation

- `npm test`: frontend **237/237** across 39 files; backend **119/119** across 13 files. Backend passed without a PostgreSQL service after the outage fallback test was isolated from external state.
- `npm run lint`: passed.
- `npm run build`: shared types, backend, and frontend passed.
- `npm audit --audit-level=low`: zero known vulnerabilities.
- `prisma validate`: passed with Prisma 6.12.0.
- Existing local Docker PostgreSQL: Prisma reports all 3 migrations applied and the schema up to date.
- `docker compose --env-file .env.production.example config --quiet`: passed after the one-shot migration service and shared backend image were configured.
- Node 24 Docker backend, migration service, and frontend images built successfully. The Compose stack itself was not started, so container health, shutdown, and recovery remain unverified.

**Evidence-based current score: 68/100.** Architecture 10/15 (feature modules and a canonical migration path; two data-access clients and process-local systems remain); security 17/25 (payment safeguards and zero dependency advisories; distributed controls/DAST/history scan remain); business logic 15/20 (transactional media ingestion and account-scoped playlist/read progress APIs; browser/provider journeys remain); testing 12/15 (356 unit/integration tests pass; no real browser suite); performance 9/15 (production build and route chunks are measured; vitals/load tests are absent); UI/UX/accessibility 5/10 (static semantics and reduced-motion coverage exist; browser/axe checks are absent). This score reflects local code evidence, not a production certification.

No production deployment, production schema mutation, or real payment was performed as part of this repository review.
