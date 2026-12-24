# Kietfolio Database Management (PostgreSQL 16)

This directory contains legacy SQL snapshots and database maintenance examples.

## Migration authority

The canonical application schema and migration history are maintained by Prisma in `apps/backend/prisma/schema.prisma` and `apps/backend/prisma/migrations/`. Docker Compose applies pending Prisma migrations once through the `backend-migrate` service before starting the API. Do not apply files from `database/migrations/` to an active application database; this older SQL history is not synchronized with the Prisma schema and is retained for reference only.

## Directory Structure
- `migrations/`: Sequential SQL migration scripts creating tables, indexes, constraints, and extensions.
- `seeds/`: Initial administrative, guestbook, and project records.
- `init.sql`: Legacy SQL snapshot; the current Compose file does not mount or execute it.

## Migration commands

Check or apply the canonical history from the repository root:

```bash
npm --prefix apps/backend run prisma:migrate:deploy
npx prisma migrate status --schema apps/backend/prisma/schema.prisma
```

For local development, create reviewed Prisma migrations with `prisma migrate dev`. Never use `prisma db push` as a production migration mechanism.

## Backup & Restore
### Dump Database
```bash
pg_dump -h localhost -U kietfolio_user -d kietfolio_db -F c -b -v -f backup_$(date +%Y%m%d).dump
```

### Restore Database
```bash
pg_restore -h localhost -U kietfolio_user -d kietfolio_db -v backup_20261015.dump
```

