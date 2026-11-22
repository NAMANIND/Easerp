# Backups

Logical backups with `pg_dump -Fc` (custom format, compressed). Scripts: `scripts/backup/backup.sh`, `scripts/backup/restore.sh`, helpers in `lib.sh`. Needs `pg_dump` / `pg_restore` of the same major version as the server (the Docker image installs `postgresql-client`).

## Which role

Every tenant table is under `FORCE ROW LEVEL SECURITY`. A plain table owner therefore cannot dump them: `pg_dump` fails with "query would be affected by row-level security policy", and `--enable-row-security` would silently dump only the rows visible with no `app.org_id`, i.e. none. Back up with a superuser or a role with `BYPASSRLS` (and `pg_read_all_data`), for example `easerp_backup` from the [README](README.md#database-roles-create-before-the-first-migration).

`backup.sh` connects with the first of `BACKUP_DATABASE_URL`, `DIRECT_URL`, `DATABASE_URL`. Use a direct connection, not the pooler. Prisma-only URL parameters (`pgbouncer=true`, `connection_limit`, `schema` ...) are stripped, because libpq rejects them.

## Take a backup

```sh
BACKUP_DATABASE_URL=postgresql://easerp_backup:...@db:5432/easerp \
BACKUP_RETENTION=14 \
scripts/backup/backup.sh /var/backups/easerp
```

Writes `easerp-<UTC timestamp>.dump` and `easerp-<UTC timestamp>.dump.sha256`, then deletes all but the newest `BACKUP_RETENTION` (default 14). It writes to a `.partial` file first, so a crash never leaves something that looks like a good backup. It exits non-zero on any failure. Output and error messages never contain the connection string or password.

## Schedule

- Daily at a quiet hour (cron or your platform's scheduler): `0 2 * * * ... scripts/backup/backup.sh /var/backups/easerp`. Alert when the job exits non-zero **or** when the newest file is older than 26 hours.
- Retention of 14 daily copies locally. Copy each dump and its `.sha256` off the machine (object storage in another region/account) with its own, longer lifecycle (for example 90 days).
- Dedicated mode: one job per client with that client's URLs and its own directory.
- Also take one manually before every deploy that includes a migration.

## Encryption

Dumps contain all business data and password hashes. Encrypt at rest: use an encrypted volume and a bucket with server-side encryption, or encrypt before upload (`age -r <key> file`, `gpg -c`). Keep the key somewhere other than the backup bucket. Restoring needs the plain dump; the `.sha256` is of the plain file.

## Restore

```sh
scripts/backup/restore.sh --yes-restore /var/backups/easerp/easerp-20260101T020000Z.dump \
  "postgresql://postgres:...@scratch-host:5432/easerp_restore"
```

- Refuses without `--yes-restore`.
- Refuses when the target equals the live `DATABASE_URL` or `DIRECT_URL` unless `--allow-live-target` is also passed. Restoring over production is a last resort: stop the app first.
- Verifies the `.sha256` file before touching the target; a missing or mismatching checksum is an error.
- Runs `pg_restore --clean --if-exists --no-owner --no-privileges --exit-on-error`. The target role needs to be a superuser or have `BYPASSRLS`, for the same RLS reason as above.
- Because ownership and privileges are not restored, **re-apply grants** afterwards, as the owner role:

  ```sql
  GRANT USAGE ON SCHEMA public TO easerp_app;
  GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO easerp_app;
  GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO easerp_app;
  ```
  (and `ALTER TABLE ... OWNER TO easerp_owner` if the restore ran as another user: `REASSIGN OWNED BY <restoring_user> TO easerp_owner;`).

pg-boss's schema (`PGBOSS_SCHEMA`) is in the dump, so queued and scheduled jobs come back with the data; jobs queued after the backup are lost.

## Restoring one organisation (shared mode)

There is no per-organisation restore. Restore the dump into a scratch database, export that organisation's rows from there, and apply them by hand with the owner role (setting `app.org_id` in the transaction). Plan this as a manual, reviewed operation.

## Tests

`scripts/backup/backup.test.ts` runs both scripts against stub `pg_dump` / `pg_restore` binaries (no database). `vitest.config.ts` collects only `src/**` and `tests/**`, so run it explicitly:

```sh
pnpm exec vitest run --config <config whose test.include has "scripts/**/*.test.ts">
```
