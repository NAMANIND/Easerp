# API guide: how to add and change endpoints

Read this first. Everything is built so a new developer can copy an existing file and be productive in minutes.

## Layout

```
src/
  app/api/
    admin/…        platform (super admin) endpoints   → auth: "admin"
    v1/…           client endpoints                   → auth: "tenant"
  server/
    http/          route() wrapper, errors, responses, pagination   (don't edit casually)
    auth/          sessions, passwords, request context
    db/            client.ts (raw), tenant.ts (org-scoped)
    permissions.ts every permission + the default roles
    modules/<area>/
      schemas.ts   Zod: what the API accepts (one schema per endpoint)
      service.ts   business logic + database calls
      *.test.ts    tests
```

Rule of three layers: **route file** (10 lines, wiring only) → **schema** (validation) → **service** (all logic).
Never put business rules in a route file or a React component.

## Add an endpoint in 4 steps

1. **Schema**: add a Zod schema to `modules/<area>/schemas.ts`.
2. **Service**: add a function to `modules/<area>/service.ts`. Tenant services take `ctx: TenantCtx` and use `ctx.db` (auto-scoped to the org).
3. **Route**: create `src/app/api/v1/<path>/route.ts`:

```ts
export const POST = route({
  auth: "tenant",
  permission: "money:add",          // omit only for endpoints every member may call
  body: createExpenseBody,
  handler: async ({ ctx, body }) => new Created(await createExpense(ctx, body)),
});
```
4. **Permission** (if new): add it to `PERMISSIONS` and to the roles that need it in `server/permissions.ts`.

`route()` does sign-in, permission + module check, read-only (impersonation) check, validation, the `{ data }` / `{ error }` envelope and error mapping for you.

## Conventions

| Topic | Rule |
|---|---|
| Success | `{ "data": … }`; lists add `"meta": { "nextCursor" }`. Return `new Page(items, nextCursor)` for lists, `new Created(data)` for 201 |
| Errors | `{ "error": { "code", "message", "fields?" } }`. Throw `AppError("CODE", msg)` or helpers `notFound()`, `conflict()`, `forbidden()`, `invalidState()`. Codes live in `http/errors.ts` |
| Money | Integer **paise** (`bigint`). JSON sends/receives strings: `"250000"` = ₹2,500. Use `shared/money.ts` at the edges |
| Dates | Business dates `YYYY-MM-DD` (`z.coerce.date()` then stored as `@db.Date`) |
| Lists | `?limit=25&cursor=<id>` using `pageQuery`, `pageArgs`, `paginate` |
| Deleting | Never delete financial rows. **Void** with a reason (`voidedAt`, `voidReason`, `voidedById`) |
| Money rows | Only create them through `modules/money/posting.ts` (`postMoneyIn`, `postMoneyOut`, `voidTxn`) |
| Transactions | Multi-row writes go in `ctx.db.$transaction(async (tx) => …)` |
| Audit | Call `audit({…})` for every sensitive change (creates, voids, edits to money, roles, settings) |
| Tenancy | Tenant code uses `ctx.db`, never `db`. The org id is never read from the request |
| Naming | Plural nouns, kebab-case paths, verbs only for actions: `POST /payables/:id/pay` |

## Auth surfaces

| Surface | Prefix | Sign in | Cookie |
|---|---|---|---|
| Super admin | `/api/admin` | `POST /api/admin/auth/login` | `ease_admin` (12 h) |
| Client app | `/api/v1` | `POST /api/v1/auth/login` or accept an invite | `ease_session` (30 d) |

Super admin "View as org" (`POST /api/admin/orgs/:id/impersonate`) gives a **read-only** client session; every non-GET is rejected with `READ_ONLY_SESSION`.

## Testing an endpoint by hand

```bash
pnpm db:seed         # creates admin@easerp.local / ChangeMe123! (dev only)
pnpm dev
curl -c jar -H 'content-type: application/json' -d '{"email":"admin@easerp.local","password":"ChangeMe123!"}' localhost:3000/api/admin/auth/login
curl -b jar localhost:3000/api/admin/orgs
```

## Endpoint index

Kept current in each module's route files (each has a one-line doc comment with method, path and body). To list them all: `grep -rn "^/\*\* \(GET\|POST\|PATCH\|PUT\|DELETE\)" src/app/api`.
