# Restore rehearsal

A backup nobody has restored is a hope, not a backup. Rehearse into a **scratch** database: never the live one, never with production credentials of the app. Do it before go-live, then at least quarterly and after any change to the backup scripts, PostgreSQL major version, or schema roles.

## Record

| Date | Operator | Dump size | Restore time | Result |
| --- | --- | --- | --- | --- |
| _not yet rehearsed_ | | | | |

Fill in a row after every run. The restore time is the number your RTO is based on; the runbook uses it.

## Steps

1. **Pick a dump** and its checksum: the newest `easerp-*.dump` plus `.dump.sha256` (copy it from off-site storage, to prove that copy works, not only the local one).
2. **Create a scratch database** on a throwaway server or a separate database on a non-production server:

   ```sh
   createdb -h scratch-host -U postgres easerp_restore
   ```
3. **Restore**, timing it:

   ```sh
   time scripts/backup/restore.sh --yes-restore easerp-YYYYMMDDTHHMMSSZ.dump \
     "postgresql://postgres:...@scratch-host:5432/easerp_restore"
   ```
   Expected: `restore complete: easerp-....dump`, exit code 0. Note the `real` time.
4. **Re-apply grants** (see [backups.md](backups.md#restore)) and create the app role on the scratch server if it does not exist.
5. **Verify the data** with a BYPASSRLS/superuser connection to the scratch database (row-level security hides tenant rows from everyone else):

   ```sql
   SELECT count(*) FROM organizations;
   SELECT count(*) FROM users;
   SELECT count(*) FROM memberships;
   SELECT migration_name, finished_at FROM _prisma_migrations ORDER BY started_at DESC LIMIT 5;
   ```
   Expected: the counts equal (or are slightly behind, by the time since the backup) the same queries on production, and the newest migration has a non-null `finished_at` and matches `ls prisma/migrations | tail -1`.
6. **Boot the app against the scratch database** and prove a login works:

   ```sh
   docker run --rm -p 3100:3000 \
     -e DATABASE_URL=postgresql://easerp_app:...@scratch-host:5432/easerp_restore \
     -e DIRECT_URL=postgresql://easerp_owner:...@scratch-host:5432/easerp_restore \
     -e BETTER_AUTH_SECRET=<a rehearsal-only secret> \
     -e BETTER_AUTH_URL=http://localhost:3100 -e NEXT_PUBLIC_APP_URL=http://localhost:3100 \
     easerp:TAG
   curl -fsS http://localhost:3100/api/health     # {"status":"ok"}
   ```
   Then sign in at `http://localhost:3100` as a known user and open the dashboard. Expected: the organisation's data is visible. (The health check alone does not prove the database is usable; the login does.)
7. **Corruption check (once per script change)**: flip one byte of a copy of the dump and run step 3 on it. Expected: `error: checksum mismatch ...` and no change to the database.
8. **Clean up**: `dropdb -h scratch-host -U postgres easerp_restore`, delete the downloaded dump, and record the row in the table above.

## Not rehearsed yet

This document was written without access to a PostgreSQL server or Docker, so the commands and timings above are unmeasured. The first operator to run it fills in the table; until then the restore time is unknown and should not be quoted to a client.
