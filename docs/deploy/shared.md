# Shared mode: one deployment, one database, many organisations

This is the default. All organisations live in the same database; row-level security (`app.org_id`) keeps them apart. Organisations are created by a platform admin in the admin console (`/admin`), not by deploy steps.

## Set up

1. Provision PostgreSQL and a pooler. Create the roles and read the notes in [README.md](README.md#database-roles-create-before-the-first-migration).
2. Prepare one env file (all variables are in the [README table](README.md#environment-variables-all-modes)):

   ```sh
   NODE_ENV=production
   DATABASE_URL=postgresql://easerp_app:...@pooler:6432/easerp?pgbouncer=true
   DIRECT_URL=postgresql://easerp_owner:...@db:5432/easerp
   ADMIN_DATABASE_URL=postgresql://easerp_owner:...@db:5432/easerp
   BETTER_AUTH_SECRET=<openssl rand -base64 32>
   BETTER_AUTH_URL=https://app.example.com
   NEXT_PUBLIC_APP_URL=https://app.example.com
   ```
3. Migrate, seed and create the first admin: see [README](README.md#migrate).
4. Run two or more app replicas behind a TLS-terminating load balancer that health-checks `/api/health`.
5. Schedule backups ([backups.md](backups.md)) and rehearse a restore ([restore-rehearsal.md](restore-rehearsal.md)) before taking real data.

## Operating notes

- One backup covers every organisation. Restoring it restores all of them to the same moment: there is no per-organisation restore (see backups.md for the workaround).
- Plan limits and enabled modules per organisation are data (`plans`, `org_modules`), changed in the admin console. Releasing code does not change them.
- Roll out and roll back: [README](README.md#roll-out-and-roll-back).
