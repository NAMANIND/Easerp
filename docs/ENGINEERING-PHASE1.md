# Phase 1 with the ant colony: setup, check config, tasks

Phase 1 of `BUILD-SPEC.md` section 16 (Foundation), split into three tasks so each stays under the cost cap.
Run them in order. Check each one yourself before starting the next.

## Setup by hand (once, before adding the project in Engineering)

```bash
cd ~/Easerp
pnpm create next-app@latest . --ts --tailwind --eslint --app --src-dir --use-pnpm --import-alias "@/*"
pnpm add @prisma/client zod better-auth @tanstack/react-query react-hook-form @hookform/resolvers pino
pnpm add -D prisma vitest @vitest/coverage-v8 tsx prettier
mkdir -p prisma && git mv docs/schema.prisma prisma/schema.prisma
cp .env.example .env 2>/dev/null; createdb easerp && createdb easerp_test
pnpm prisma validate
```

Add these to `package.json` scripts (the checks call them):

```json
"typecheck": "tsc --noEmit",
"test": "vitest run",
"db:validate": "prisma validate"
```

Create a minimal `vitest.config.ts`, make sure `.env` is gitignored, and commit.
Both databases live on localhost: `easerp` for dev, `easerp_test` for tests.

`docs/ARCHITECTURE.md` (v0.3) is superseded by `BUILD-SPEC.md`. Delete it or mark it, so the agent does not follow both.

### Status (done by Claude, not committed)

The Next.js app, packages, schema move, scripts and `vitest.config.ts` are in place and all four checks pass.
- Prisma is pinned to **6** (`prisma@6`, `@prisma/client@6`): the schema keeps `url`/`directUrl` in the datasource, which Prisma 7 rejects.
- `db:validate` carries dummy database URLs, so it needs no `.env`.
- `eslint.config.mjs` ignores `prototype/` and `docs/`.
- **Postgres is not installed.** Not needed until the first DB test (task 1.1). Either `brew install postgresql@16` then `createdb easerp easerp_test`, or have the colony use an embedded Postgres (PGlite) for tests.

## Check config (project settings in Engineering)

| Field | Value |
|---|---|
| Checks, in order | `pnpm db:validate`, `pnpm typecheck`, `pnpm lint`, `pnpm test` |
| Quick checks | `pnpm typecheck` |
| Prepare | `pnpm install --frozen-lockfile && pnpm prisma generate` |
| Cost cap per task | $12 |
| Never touch | `.env`, `.env.local`, `docs/BUILD-SPEC.md` |
| Allowed domains | none |
| Loop | fix checks on, review on, 3 rounds, spec on, auto-PR off |

Before task 1.1, confirm that a sandboxed test can reach Postgres on `localhost:5432`.
If it cannot, tenant isolation cannot be proven by tests. Ask the first task to run one trivial DB test and report;
if it fails, add `localhost` to allowed domains. Do not skip this.

## Task 1.1: Database, RLS, tenant client

> Read `docs/BUILD-SPEC.md` sections 3.4, 7, 13 and 14, and `prisma/schema.prisma`.
> Do, in this order:
> 1. `prisma/migrations`: generate the initial migration from the schema. Then add `prisma/migrations/<timestamp>_rls/migration.sql` with row-level security policies for every table that has an `orgId`. Policies read `current_setting('app.org_id')`. Platform tables stay out of RLS.
> 2. `src/server/db.ts`, `tenantDb.ts` and `adminDb.ts`. `tenantDb(orgId)` runs each call in a transaction that first sets `app.org_id`. A query with no org set returns nothing; it must never see all rows.
> 3. `src/shared/money.ts`: paise helpers (BigInt), `formatINR`, `amountInWords`, with the BigInt-in-JSON handling from section 13.1.
> 4. `prisma/seed.ts` per section 14.3: first platform admin, two plans, a small demo org.
>
> Tests (Vitest, against `easerp_test`): the tenant-isolation test, where org B must see zero of org A's rows on every tenant table. A second test with no org set must return zero rows. Money math: round trips, rounding and words in rupees and paise. Then update `package.json` scripts so `pnpm test` runs all of it.
> Done means: `pnpm db:validate`, `typecheck`, `lint` and `test` all pass, and the isolation test is listed by name in your final message. Do not change the schema except to fix a validation error; if you must, say exactly what and why.

## Task 1.2: Auth, context, audit, idempotency

> Read BUILD-SPEC sections 3.3, 5, 6 and 12.3, and the auth tables in the schema.
> Do: Better Auth set up with the schema's auth tables (email and phone OTP for staff, with the OTP sender behind an interface that logs in dev). `getCtx()` returns user, org, role, permissions and site scope. `permissions.ts` has a single `can(ctx, action, resource)`. `audit.ts` writes an audit row inside the same transaction as the change. `idempotency.ts` replays a stored response for a repeated key.
> Tests: a suspended org is blocked; a role without a permission is refused; the same idempotency key twice creates one row; an audit row exists for every write helper; two concurrent calls with the same key create one row.
> Done means: all checks pass and the four behaviours above each have a named test. No real SMS or email is sent anywhere.

## Task 1.3: Middleware, empty shells, CI

> Read BUILD-SPEC sections 3.2, 4, 10.2 and 10.3.
> Do: `src/middleware.ts` rewrites one public URL to `/m/...` or `/d/...` by UA and a cookie override, with the fallback when only one side exists, and `Vary` headers. Empty shells for mobile (bottom nav) and desktop (sidebar) and `/admin`. `/api/health`. `.github/workflows/ci.yml` running db:validate, typecheck, lint and test on a blank database, plus a migration check.
> Tests: the user-agent and cookie matrix, the missing-counterpart fallback, and `Vary`.
> Done means: all checks pass, `pnpm dev` serves both shells, and you show a screenshot of each at 390×844 and 1440×900.

## What to check yourself after each task

- 1.1: read the RLS file. Look for a table with `orgId` and no policy. A wrong "done" here is a data leak.
- 1.2: confirm no test passes only because it asserts what the code returns.
- 1.3: open both shells in a browser.
- Any task that edits `package.json` or `vitest.config.ts` is flagged by the check-config rule. That is expected here; look at what changed in the test config.
