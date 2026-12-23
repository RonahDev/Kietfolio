# Infrastructure Audit â€” Stage A

## Evidence

- Vercel build at the time of the previous deployment used Node 24 after the root engine was pinned; API health was verified in the prior deployment task. This audit did not repeat production calls.
- Docker Engine 29.10.2 is available. `docker compose config --quiet` succeeds when required variables are explicitly supplied. The repository does not auto-load `.env.local`; empty required Compose values cause validation failure.
- `docker compose build` completed successfully for the Node 24 backend and frontend images. Build output reported zero npm vulnerabilities inside backend/frontend image installs.
- Backend container runs as `node`; frontend is Nginx. Compose keeps DB and backend on a private network and provides health checks. Caddy persists its ACME state.
- Backend Docker `CMD` runs Prisma migration on container startup. Vercel build no longer runs migrations in the audited source state.
- CI workflow uses Node 22 and blocks deployment on lint/test job; Pages publication commands themselves continue on error.

## Findings

| ID | Severity | Finding |
|---|---|---|
| I-01 | High | No reviewed backup/restore execution evidence for the production Neon database. `database/README.md` documents `pg_dump`/`pg_restore`, but no scheduled backup/restore verification was found. |
| I-02 | Medium | Root Compose needs many required env values, but `.env.local` is Vercel-local and ignored. There is no safe Compose-specific env setup file in the repository. |
| I-03 | Medium | CI Node 22 differs from Node 24 production images. |
| I-04 | Medium | Runtime migration on each Docker backend startup can contend during multi-replica restarts; no single migration job/lock policy is documented. |
| I-05 | Medium | GitHub Pages deployment steps suppress errors with `continue-on-error`, reducing deployment signal quality. |
| I-06 | Medium | Health route and container health checks establish liveness, but no monitoring/alerting or error-reporting SaaS configuration was found in repository configuration. |
| I-07 | Low | No explicit PostgreSQL backup policy, retention, RPO/RTO, or Neon restore drill is documented. |
| I-08 | Low | `.env.production.example` includes realistic client payment/contact fields and a Firebase web configuration. These may be intended public values, but should be checked for ownership and Firebase API/referrer restrictions. No secret values are reproduced here. |

## Not run

The compose stack was not started: its proxy binds ports 80/443 and startup can run DB bootstrap/migrations. This avoids changing local services or persistent volumes. Docker image builds are validated; runtime health, shutdown, and recovery were not tested in an isolated Compose stack.

## Docker and configuration revalidation — 2026-12-22

- Added a tracked production env template that documents placeholders only, disables VNPay when no complete production credential tuple is supplied, and aligns database defaults with Compose. No merchant key or secret is present.
- PostgreSQL host access is bound to `127.0.0.1` only. The existing local database was recreated with its existing `kietfolio_postgres_data` volume and published on host port 5434 because port 5432 was already occupied. Health check and Prisma migration status pass; schema is up to date.
- Compose config validates against `.env.production.example`. The Node 24 backend/frontend image rebuild completed successfully; backend and frontend npm installs reported 0 vulnerabilities and both production build stages passed.
- The existing `docker-compose.yml` backend startup still runs migrations per replica; a dedicated single migration job remains a deployment improvement.
