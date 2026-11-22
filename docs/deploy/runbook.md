# Runbook

Each task is a list you can follow without other context. Values like `TAG` are the image tag from your registry; `prod.env` is the env file for the affected deployment (for a dedicated client, that client's file). Never paste connection strings or secrets into chat or tickets.

## 1. Is it up? (health check)

1. `curl -fsS https://<app-domain>/api/health` should print `{"status":"ok"}`. This only proves the process answers.
2. Check the database: `psql "$DIRECT_URL" -c 'select 1'`.
3. Sign in as a normal user and open the dashboard. If that fails while step 1 passes, the database or `DATABASE_URL` is the problem: go to task 4 or 5.
4. Look at the app logs (JSON lines, `LOG_LEVEL`) and Sentry if enabled.

## 2. Roll back a bad release

1. Find the previous good image tag.
2. Did the release include a migration (`ls prisma/migrations`, compare with `_prisma_migrations`)? 
   - **No**: redeploy the previous tag, one replica at a time; check `/api/health` on each. Done.
   - **Yes, and the old code still works with the new schema** (the migration only added things): redeploy the previous tag as above.
   - **Yes, and the old code breaks**: stop the app, then do task 5 (restore) from the backup taken before the deploy, then deploy the previous tag. Data written since the backup is lost: tell the owner before you do this.

## 3. Rotate a secret

1. **`BETTER_AUTH_SECRET`**: set a new value (`openssl rand -base64 32`) in `prod.env` and restart all replicas together. Everyone is signed out. Do not run replicas with different values.
2. **Database passwords**: `ALTER ROLE easerp_app PASSWORD '...'` (same for `easerp_owner`, `easerp_backup`), update `DATABASE_URL` / `DIRECT_URL` / `ADMIN_DATABASE_URL` / `BACKUP_DATABASE_URL`, and restart the app. Update the backup job's env too, or tomorrow's backup fails.
3. Verify with task 1. Revoke the old value everywhere it was stored (secret manager history, CI).
4. If a secret leaked: rotate first, then review the audit log (`audit_logs`) for the period.

## 4. A migration failed

1. Do not rerun blindly. Read the error: `docker run --rm --env-file prod.env easerp:TAG pnpm exec prisma migrate status`.
2. If the app is still on the previous tag and the failed migration made no changes (it runs in a transaction on PostgreSQL), fix the cause (missing role, lock held, disk full) and rerun `pnpm exec prisma migrate deploy`.
3. If `migrate status` reports a **failed** migration that partly applied, stop. Take a backup now (task 6 step 1 covers it), then either undo its changes by hand and run `pnpm exec prisma migrate resolve --rolled-back <migration_name>` followed by `migrate deploy`, or restore the pre-deploy backup (task 5).
4. Keep the app on the previous tag until `migrate status` says "Database schema is up to date".
5. Special case: if the RLS migration warned that `easerp_app` did not exist, create the role and re-run the grants at the bottom of `prisma/migrations/20260101000100_rls/migration.sql`.

## 5. Restore from backup

Use only when data is lost or damaged. Needs: the dump and its `.sha256`, a superuser or BYPASSRLS connection, `pg_restore`.

1. Announce downtime and stop the app replicas.
2. Take a backup of the current state first, even if it is damaged (`scripts/backup/backup.sh /var/backups/easerp`).
3. Choose the dump; prefer the newest one that predates the problem.
4. Restore into a **new** database if you can (`createdb easerp_new`), then switch `DATABASE_URL`/`DIRECT_URL` to it. This is the safe path and you can switch back.
5. Only if you must restore over the live database: `scripts/backup/restore.sh --yes-restore <dump> "<live direct url>" --allow-live-target`.
6. Re-apply grants to `easerp_app` ([backups.md](backups.md#restore)).
7. Run `pnpm exec prisma migrate status` with the new image; apply pending migrations if the dump is older than the code.
8. Start one replica, run task 1, then start the rest.
9. Record what happened and the restore time in [restore-rehearsal.md](restore-rehearsal.md).

## 6. Before any risky change

1. `BACKUP_DATABASE_URL=... scripts/backup/backup.sh /var/backups/easerp` (check the printed path exists and the `.sha256` file is next to it).
2. Copy both files off the machine.
3. Note the currently deployed tag.
