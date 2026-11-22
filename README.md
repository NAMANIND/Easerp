# Easerp

Payroll, billing (GST invoices) and expenses with traceable funds for small businesses. Multi-tenant, online, English, INR.

Three clients on one API:

| Client | URL | For |
|---|---|---|
| **Mobile app** | `/` on a phone | Entering things fast: attendance, challans, New entry |
| **Desktop app** | `/` on a computer | Dashboard, tables, bill editor, reports, settings |
| **Super admin** | `/admin` | Platform staff: create organizations, plans, modules, audit |

A **client** can run up to three separate **firms** (the first is the Primary firm); see `docs/FIRMS.md`.

The proxy (`src/proxy.ts`) serves the mobile or desktop page set for the same URL. `Mobile view` / `Desktop view` links set an `ease_view` cookie to override it.

## Run it

Requirements: Node 22+, pnpm, a PostgreSQL database.

```bash
pnpm install
cp .env.example .env          # set DATABASE_URL and DIRECT_URL
pnpm db:deploy                # apply migrations (use `pnpm db:migrate` while developing the schema)
pnpm db:seed                  # first platform admin + two plans (dev only)
pnpm dev                      # http://localhost:3000
```

- **Super admin:** open `/admin/login`. The seed creates `admin@easerp.local` with the dev password printed in `prisma/seed.ts`; set `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` before seeding to choose your own, and change it for anything real.
- **A client organization:** create one in `/admin` (Organizations → New). It shows a one-time invite link; open it to create the owner's account.

## Scripts

| Script | What it does |
|---|---|
| `pnpm dev` / `build` / `start` | Next.js |
| `pnpm typecheck` | `next typegen` + `tsc` |
| `pnpm lint` | ESLint |
| `pnpm test` | Fast unit tests (no database) |
| `pnpm test:int` | Integration tests against a separate `*_test` database on the same server (created automatically; refuses to run on any other database) |
| `pnpm db:migrate` / `db:deploy` / `db:seed` / `db:studio` | Prisma |

## How the code is laid out

```
src/
  app/
    api/v1/…        client API   (auth: "tenant")
    api/admin/…     platform API (auth: "admin")
    m/…             mobile pages          d/…   desktop pages        admin/…  super admin pages
  server/
    http/           route() wrapper, errors, pagination, responses
    auth/           sessions, passwords, request context
    db/             client.ts (raw), tenant.ts (organization-scoped)
    permissions.ts  every permission and the default roles
    modules/<area>/ schemas.ts (Zod) + service.ts (the rules) per area
  features/<area>/  client hooks and screens per area (mobile/ and desktop/)
  ui/               primitives, mobile/, desktop/, admin/
  shared/           money, dates, GST maths, api client
prisma/             schema, migrations, seed
docs/               specs, API guide, build spec
prototype/          the original clickable HTML prototype (visual reference only)
```

**The rule of three layers:** a route file (about ten lines of wiring) → a Zod schema → a service (all business rules). Never put a business rule in a route file or a React component. See `docs/API-GUIDE.md` for the four steps to add an endpoint.

## Principles

- **Money is integer paise** (`bigint`); the API sends them as strings. Use `src/shared/money.ts` at the edges.
- **Every money movement is one `MoneyTxn`**, created only through `src/server/modules/money/posting.ts`. Every money-in becomes a **fund**; expenses draw from funds.
- **Nothing is deleted.** Mistakes are voided with a reason; voided rows stay visible and stop counting.
- **Tenant isolation:** tenant code uses `ctx.db`, a Prisma client that scopes every query to the organization. The organization id is never read from the request.
- **Every sensitive action is audit-logged.**

## Docs

- `docs/BUILD-SPEC.md` — the original build specification (see its status note for where the code differs).
- `docs/API-GUIDE.md` — how to add and change endpoints.
- `docs/PAYROLL-SPEC.md`, `BILLING-SPEC.md`, `EXPENSES-SPEC.md`, `QUICK-ENTRY.md` — module behaviour.
- `docs/STATUS.md` — what is built and what is still open.
