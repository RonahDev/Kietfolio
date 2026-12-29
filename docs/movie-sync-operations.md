# Scheduled movie updates

The public RonahDev/Kietfolio repository runs `.github/workflows/movie-sync.yml`
on standard GitHub-hosted Ubuntu runners. It schedules updates at minutes
03, 13, 23, 33, 43 and 53 of every hour. Visitors do not need to open the site.
There is no paid scheduler subscription. Existing PostgreSQL/provider quotas
still apply; free scheduling does not make database or API usage unlimited.

## Runtime

The worker runs Node 24 and uses the existing ingestion service, Prisma and
PostgreSQL. Only `MOVIE_SYNC_DATABASE_URL` is supplied through a GitHub Actions
repository secret. No database credential is committed or exposed to the browser.
Production TLS verification remains enabled. The worker has its own process
role, which cannot start the HTTP application or issue authentication sessions.

Each run refreshes up to 24 recently updated movies from one catalogue page.
Expensive full archive discovery remains available through the existing admin
sync. Movie, genre, category and episode writes retain the existing transactions.
The worker fails on database errors instead of treating an in-memory fallback as
a persisted update. Empty provider responses also fail visibly.
Episode metadata is upserted in a single parameterized SQL statement, and stream
sources are deduplicated and inserted in bulk. This replaces per-episode queries
that exceeded the 15-second transaction budget during the first production run.

GitHub workflow concurrency serializes runs. An atomic nine-minute PostgreSQL
lease provides an additional guard across worker processes. Lease deletion checks
the owner token. The process exits after seven minutes; the lease expires after
a killed runner. No schema migration is needed: the lease and status use the
existing `system_settings` table. `movie_sync_worker_status` records the last
result; successful ingestion also records `movie.auto_sync` audit events.
Existing API caches can take their normal TTL to reflect worker updates.

## Operation

- Open GitHub Actions → **Scheduled movie sync** to see run logs or use **Run workflow**.
- Disable that workflow to pause updates. Production HTTP traffic is unaffected.
- Rotate `MOVIE_SYNC_DATABASE_URL` whenever database credentials change. Prefer
  a database role limited to catalogue writes, taxonomy, episodes, audit logs
  and worker settings when provisioning separate database credentials.
- Keep the repository public for free standard hosted runners. The workflow
  skips private repositories and forks rather than consuming private runner minutes.
- GitHub schedules can be delayed or dropped under load. They are a refresh
  target, not an exact ten-minute delivery guarantee. Public repositories with
  no activity for 60 days have schedules disabled by GitHub; re-enable in Actions.
- Database and upstream provider usage must remain within their free quotas.
  Do not enable paid overages merely to run this workflow.

## Validation

Targeted tests cover lock contention, token-safe cleanup, persistence failure,
upstream empty results, status writes and strict database persistence. Run:

```sh
npm --prefix apps/backend run lint
npm --prefix apps/backend run test -- src/test/scheduledMovieSync.test.ts src/test/movieSyncIngestion10Cases.test.ts
npm run build:backend
```

Sources:
- https://docs.github.com/en/actions/concepts/billing-and-usage
- https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows
