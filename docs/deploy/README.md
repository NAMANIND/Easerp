# Deploying Easerp

Source of truth for configuration is `src/server/env.ts`; for the schema, `prisma/schema.prisma` and `prisma/migrations/`. If this folder and those files disagree, the code wins: fix the docs.

| Doc | What it covers |
| --- | --- |
| [shared.md](shared.md) | One deployment and one database serving many organisations |
| [dedicated.md](dedicated.md) | One deployment and one database per client |
| [backups.md](backups.md) | Backup and restore scripts, schedule, retention, encryption, roles |
| [restore-rehearsal.md](restore-rehearsal.md) | Step-by-step restore into a scratch database, with expected output |
| [runbook.md](runbook.md) | On-call tasks: health, rollback, secrets, failed migration, restore |

## What runs

- **App**: one container from the repo `Dockerfile` (Next.js, `pnpm start`, port 3000, non-root user). Stateless: scale by adding replicas.
- **Database**: PostgreSQL. Tenants are isolated by row-level security (migration `20260101000100_rls`).
- **Jobs**: pg-boss runs inside the same database, in schema `PGBOSS_SCHEMA` (default `pgboss`). No Redis or other queue.

## Build

```sh
docker build -t easerp:$(git rev-parse --short HEAD) .
```

The build uses placeholder environment values and bakes in no secrets. Everything else comes from the environment at run time.

## Database roles (create before the first migration)

The RLS migration expects two roles. Create them once per database:

```sql
CREATE ROLE easerp_owner LOGIN PASSWORD '...';            -- owns the tables, runs migrations and the seed
CREATE ROLE easerp_app   LOGIN PASSWORD '...' NOBYPASSRLS; -- the application; must NOT be a superuser or have BYPASSRLS
CREATE ROLE easerp_backup LOGIN PASSWORD '...' BYPASSRLS;  -- backups only
GRANT pg_read_all_data TO easerp_backup;
GRANT ALL ON SCHEMA public TO easerp_owner;
```

If `easerp_app` does not exist when the RLS migration runs, the grants are skipped with a WARNING and the app cannot read any table. Create the role, then re-run the `GRANT` and `ALTER DEFAULT PRIVILEGES` statements at the bottom of `prisma/migrations/20260101000100_rls/migration.sql`.

| Variable | Used by | Role |
| --- | --- | --- |
| `DATABASE_URL` | the app at run time | `easerp_app`, through the pooler |
| `DIRECT_URL` | `prisma migrate deploy`, backups | `easerp_owner`, direct to Postgres (not through the pooler) |
| `ADMIN_DATABASE_URL` | platform-admin screens and the seed | `easerp_owner`; the only place RLS is deliberately bypassed. It never falls back to `DATABASE_URL`. |
| `BACKUP_DATABASE_URL` | `scripts/backup/backup.sh` (optional) | `easerp_backup` |

(Role names above are the ones the migration comments use; the migration only hard-codes `easerp_app`.)

## Migrate

Migrations are a separate step, never run on container start (replicas would race):

```sh
docker run --rm --env-file prod.env easerp:TAG pnpm exec prisma migrate deploy
```

`prisma migrate deploy` uses `DIRECT_URL`. Check the result: `pnpm exec prisma migrate status`, or `SELECT migration_name, finished_at FROM _prisma_migrations ORDER BY started_at;`.

## First admin and seed data

```sh
docker run --rm --env-file prod.env -e SEED_ADMIN_EMAIL=you@example.com easerp:TAG pnpm exec tsx prisma/seed.ts
```

The seed is idempotent (upserts on natural keys; safe to run twice). It needs `ADMIN_DATABASE_URL`. With `SEED_ADMIN_EMAIL` it also creates a platform admin user with no password: sign in with the one-time-code or password-reset flow. Remove nothing afterwards; rerunning is harmless.

## Roll out and roll back

1. Take a backup (`scripts/backup/backup.sh`, see [backups.md](backups.md)).
2. Build and push the new image tag.
3. Run `migrate deploy` with the new image.
4. Roll the app containers to the new tag, one replica at a time; wait for `/api/health` (see below) to return 200 on each.
5. Roll back the app by redeploying the previous tag. **Migrations are forward-only**: if the new migration is not backward compatible, roll back by restoring the pre-deploy backup (see [runbook.md](runbook.md)). Write migrations so the previous app version still works (add columns nullable, drop in a later release).

`GET /api/health` returns `{"status":"ok"}`. It is a liveness probe only: it does not touch the database or the environment. Check the database separately (`psql "$DIRECT_URL" -c 'select 1'`) and log in once after each rollout. The image has a `HEALTHCHECK` on this endpoint.

## Environment variables (all modes)

| Variable | Required | Notes |
| --- | --- | --- |
| `NODE_ENV` | no | `production` in the image |
| `DATABASE_URL` | yes | Pooled application connection. Through pgbouncer add `?pgbouncer=true`. |
| `DIRECT_URL` | for migrations/backups | Direct connection, no pooler |
| `ADMIN_DATABASE_URL` | for admin screens and seed | Privileged; keep out of any container that does not need it |
| `BETTER_AUTH_SECRET` | yes | At least 16 characters; generate with `openssl rand -base64 32` |
| `BETTER_AUTH_URL` | yes | Public base URL of this deployment, e.g. `https://app.example.com` |
| `NEXT_PUBLIC_APP_URL` | yes | Same public URL. Currently read by server code only; Next.js inlines `NEXT_PUBLIC_*` at build time if client code ever uses it |
| `APP_BASE_URL` | no | Base URL for links in emails and PDFs, when different from the above |
| `SENTRY_DSN`, `NEXT_PUBLIC_SENTRY_DSN` | no | Blank means Sentry is off |
| `LOG_LEVEL` | no | `fatal`..`silent`, default `info` |
| `PGBOSS_SCHEMA` | no | Default `pgboss`; lives inside the same database and so inside every backup |

Blank values count as unset. A missing or invalid required variable stops the app with one error that lists all of them.
