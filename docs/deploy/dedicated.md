# Dedicated mode: one deployment and one database per client

Same image, same migrations, same code as shared mode (see `docs/ARCHITECTURE.md`). Only the configuration differs: each client gets its own database, its own secrets and its own domain. Isolation comes from separate infrastructure, and RLS still applies inside each database.

## Per-client set up

1. Create a new database and the three roles ([README](README.md#database-roles-create-before-the-first-migration)). Use **different passwords and a different `BETTER_AUTH_SECRET` per client**: a shared secret would let one client's session cookies be forged against another.
2. Create `client-<name>.env` with that client's `DATABASE_URL`, `DIRECT_URL`, `ADMIN_DATABASE_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL` and `NEXT_PUBLIC_APP_URL` (their own domain). Everything else follows the [README table](README.md#environment-variables-all-modes). Give each client its own `PGBOSS_SCHEMA` only if two clients ever share a database (not recommended).
3. One image serves every client: all URLs are read from the environment at run time (the `NEXT_PUBLIC_*` variables are only read by server code today, in `src/server/env.ts` and `src/server/jobs/signedUrl.ts`). If client-side code starts using them, they are inlined at build time and this step needs a per-client build.
4. Migrate with that client's env file, then seed and create their first admin ([README](README.md#migrate)). Then, in the admin console of that deployment, create the client's organisation.
5. Schedule that client's backups with that client's URLs, into a separate directory or bucket prefix per client.

## Operating notes

- **Upgrades**: run the roll out steps per client, one at a time, starting with an internal or low-risk client. Every client's database must be migrated before its containers move to the new tag. Keep a table of client → deployed tag.
- **Restore** affects only that client, which is the main benefit over shared mode.
- **Cost of many clients**: N databases, N backup jobs, N rehearsals. Script the loop over `client-*.env` files; do not edit the same shell session's variables between clients (`set -a; . client-x.env; set +a` in a subshell).
- Moving a client between modes means a data export/import and is not covered here.
