# Deploy Kietfolio to production

The production stack is the repository root `docker-compose.yml`: React/Vite served by Nginx, Express API, PostgreSQL 16, and Caddy HTTPS. PostgreSQL data is stored in the named Docker volume `postgres_data` and is not published to the internet.

The Dockerfiles in `infra/docker/` are the canonical build definitions. The old `infra/vps/Dockerfile.*` files were removed because they described unrelated Next.js/Fastify applications and were not used by this stack.

## Requirements

- A Linux VPS with Docker Engine and Docker Compose v2.
- A domain whose DNS A/AAAA records point to the VPS.
- Inbound TCP ports 80 and 443 (and UDP 443 for HTTP/3).
- A VNPay merchant account for live payments. The example uses VNPay sandbox until `VNP_URL` is changed.

## Configure and start

From the repository root:

```sh
cp .env.production.example .env
```

Edit `.env` with the real domain, owner email, Firebase settings if Google sign-in is enabled, and VNPay credentials. Generate unique values for the database, JWT, and session secrets:

```sh
openssl rand -hex 32
```

Set `BOOTSTRAP_ADMIN_PASSWORD` to a unique password of at least 20 characters for the first start. Start the stack:

```sh
docker compose config
docker compose up -d --build
docker compose ps
docker compose logs -f backend
```

Compose runs the one-shot `backend-migrate` service before starting the API. On an empty database, the API then creates one `super_admin` using `ADMIN_EMAIL` and the bootstrap password. After the first successful startup, remove `BOOTSTRAP_ADMIN_PASSWORD` from `.env`; the existing admin password is not reset on subsequent starts. Sign in at `https://<DOMAIN>/admin`.

Caddy obtains and renews the TLS certificate. The frontend and API share the same origin, so requests go through `/api` and the backend allows the configured HTTPS origin.

## PostgreSQL operations

Check backend and database readiness:

```sh
docker compose ps
docker compose exec db sh -lc 'pg_isready -U "$POSTGRES_USER" -d "$POSTGRES_DB"'
```

Create a database backup before upgrades:

```sh
docker compose exec -T db sh -lc 'pg_dump -U "$POSTGRES_USER" "$POSTGRES_DB"' > kietfolio-$(date +%F).sql
```

Restore into a stopped or maintenance-mode stack:

```sh
docker compose exec -T db sh -lc 'psql -U "$POSTGRES_USER" "$POSTGRES_DB"' < kietfolio-backup.sql
```

The named volume survives container recreation. `docker compose down -v` deletes PostgreSQL and Caddy data; do not use `-v` when preserving production data.

## Updates

Back up PostgreSQL, pull the new code, then run:

```sh
docker compose up -d --build
docker compose ps
```

Compose applies committed Prisma migrations through the one-shot migration service before API startup. Keep `.env` outside version control and rotate any credentials that were previously used in a committed example file.
