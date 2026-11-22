# Easerp – Build Specification (v0.4)

> **Status note (read first).** This document is the original plan. The built app follows it closely, with these deliberate differences:
> - **Auth** uses our own opaque-token sessions with argon2 passwords (`src/server/auth`), not Better Auth. Phone/email OTP is not built; login is email or phone + password, plus invite links.
> - **Tenant isolation** is enforced by the organization-scoped Prisma client (`src/server/db/tenant.ts`), not by Postgres row-level security. RLS could be added later as a second layer.
> - **Routing** uses Next.js 16 `proxy.ts` (formerly middleware) rewriting to `app/m/*` and `app/d/*`; Super Admin lives at `app/admin/*`.
> - **Jobs / PDFs / files:** bill PDFs are rendered in-process with `@react-pdf/renderer`; there is no job queue. File uploads use a storage provider that defaults to local disk.
> - **Models/endpoints** evolved (see `prisma/schema.prisma` and the route files). `docs/API-GUIDE.md` and `docs/STATUS.md` are the current truth.

**Audience:** the engineer or AI session that will build the production app. This document is the single entry point. Nothing is built yet; `prototype/` is a clickable HTML reference only.

**Source of truth, in order:** this document → [`schema.prisma`](schema.prisma) → the module specs ([PAYROLL](PAYROLL-SPEC.md), [BILLING](BILLING-SPEC.md), [EXPENSES](EXPENSES-SPEC.md), [QUICK-ENTRY](QUICK-ENTRY.md)) → [ARCHITECTURE.md](ARCHITECTURE.md) (v0.3, superseded where this file differs) → the `prototype/` screens for look and flow.

---

## 1. Product in one page

A multi-tenant, online-only, English, INR ERP for small Indian businesses (first client: a local multi-line business). Modules: **Payroll**, **Billing**, **Money & Expenses**, **Reports**. Built to be sold to many businesses from one codebase.

Three clients on one backend:

| Client | Who | Feel |
|---|---|---|
| **Mobile app** (`(mobile)` route group) | Client staff and owners on phones | 100% mobile: entry-first, thumb-reachable, no dashboards |
| **Desktop app** (`(desktop)` route group) | Client owners and accountants on a computer | 100% dashboard: sidebar, tables, filters, side panels, keyboard |
| **Super Admin** (`/admin`) | Us (platform staff) | Desktop dashboard to create orgs and manage the platform |

Decisions already made (do not re-open):

1. **Layouts are separate products, not a responsive squeeze.** Custom pages per client; some pages exist on one client only.
2. **One API.** Both clients call the same `/api/v1` endpoints and the same server services.
3. **Middleware picks the client.** One URL space; middleware rewrites to the right route group (§3.2).
4. **No "admin" role inside client orgs.** Every client's top role is **Owner**. The only admin is Super Admin (us).
5. **Super Admin creates organizations.** No self-serve signup in v1.
6. **Every money-in is a Fund**; expenses draw from funds (§8.3). Mobile Home has no numbers; its floating **New entry** button (two tabs: Money out / Money in) is the main action.
7. **Money is integer paise.** Financial rows are voided, never deleted.
8. **Postgres + Prisma.** The user will supply `DATABASE_URL`; the schema and migrations must run on a blank database.

---

## 2. Tech stack

| Concern | Choice | Notes |
|---|---|---|
| Framework | **Next.js (latest stable, App Router), TypeScript strict** | Route groups, middleware, route handlers |
| Styling | **Tailwind CSS v4** + **shadcn/ui** (Radix) | Design tokens in CSS variables; dark mode ready |
| DB | **PostgreSQL 15+** | RLS for tenant isolation |
| ORM | **Prisma** (`schema.prisma` in this folder; move to `prisma/schema.prisma`) | `DATABASE_URL` pooled, `DIRECT_URL` for migrations |
| Validation | **Zod** | One schema per endpoint, shared by server and clients |
| Server state | **TanStack Query** | Both clients |
| Forms | **react-hook-form + Zod resolver** | Headless form logic shared, UI per client |
| Auth | **Better Auth** (email + phone OTP; sessions in DB) | Auth tables in the schema follow its core shape; regenerate if another library is chosen |
| Files | S3-compatible storage (Cloudflare R2 / S3) via signed URLs | `Attachment` rows hold keys |
| PDFs | Server-side HTML → PDF (Playwright/Chromium or `@react-pdf/renderer`) | Bills, pay slips, statements |
| Jobs | `pg-boss` (Postgres-backed queue) | PDF generation, report exports, reminders later |
| Money math | integer paise helpers (`BigInt`) + `Decimal` for qty/percent | §13.1 |
| Tests | **Vitest** (unit/integration), **Playwright** (e2e, both viewports) | §15 |
| Tooling | pnpm, ESLint, Prettier, Husky + lint-staged, GitHub Actions CI | |
| Observability | Sentry, structured logs (pino), `/api/health` | |

Icons: **lucide-react**. Font: Inter (or Geist) via `next/font`. Charts: Recharts (desktop dashboards only).

---

## 3. Architecture

```
                 Browser
   ┌──────────────┬──────────────┬─────────────┐
   │ (mobile)     │ (desktop)    │ /admin      │   three layouts + page sets
   └──────┬───────┴──────┬───────┴──────┬──────┘
          └──── middleware.ts (device + auth gate) ────┘
                         │
              /api/v1/*  route handlers      ← the ONLY way UIs touch data
                         │
              src/server/modules/*  services  (domain rules live here)
                         │
              Prisma (tenant-scoped client) → PostgreSQL (RLS)
                         │
              Object storage · pg-boss jobs
```

### 3.1 Layers and the one hard rule
- **Route handlers are thin:** parse with Zod, authorize, call a service, return JSON.
- **Services own business rules** (ledger math, fund allocation, bill numbering). No business rule may live in a React component. This is what keeps the two clients from drifting.
- **Clients never import `@prisma/client`.** They use typed API clients built from the shared Zod schemas in `src/shared/`.

### 3.2 Device routing (middleware)
Goal: one URL (`/payroll/workers`), different page per device.

```
app/
  (mobile)/layout.tsx          → mobile shell (bottom nav, floating New entry)
  (mobile)/payroll/...         → mobile pages
  (desktop)/layout.tsx         → desktop shell (sidebar, top bar, command palette)
  (desktop)/payroll/...        → desktop pages
  admin/layout.tsx             → super admin shell (always desktop)
  (auth)/login/...             → shared auth screens (responsive, simple)
```

Because two route groups cannot both own `/payroll`, put real pages under internal prefixes and **rewrite** to them:

```
app/m/**   mobile pages      (internal, never shown in the address bar)
app/d/**   desktop pages
```

`middleware.ts` flow:
1. Skip `/api`, `/_next`, `/admin`, `/login`, static files.
2. Decide view: cookie `ease_view=mobile|desktop` (user override) → else `Sec-CH-UA-Mobile` / User-Agent → default desktop. Tablets count as desktop.
3. If the user is unauthenticated → redirect to `/login`.
4. `NextResponse.rewrite('/m' + pathname)` or `'/d' + pathname`. If that page does not exist for the chosen client, rewrite to a **fallback** (§10.3).
5. Set `Vary: Cookie, Sec-CH-UA-Mobile` and `Accept-CH: Sec-CH-UA-Mobile` so caches never serve the wrong client.

Manual switch: "Use desktop view / Use mobile view" link sets the cookie and reloads. Middleware also runs a cheap existence check via a generated route manifest (a build script emits the list of `m/` and `d/` paths), not a filesystem call.

### 3.3 Auth and request context
- Session cookie → `ctx = { userId, orgId, membership, permissions, modules, isPlatformAdmin, impersonation? }` built once per request in `getCtx()`.
- `orgId` comes from the session's `activeOrgId` (users with several orgs get an org switcher). It is **never** read from the client body or URL.
- Every handler: `const ctx = await requireCtx({ module: 'PAYROLL', permission: 'payroll:pay' })`. This also rejects when the org is suspended or the module is disabled by Super Admin.

### 3.4 Tenant isolation (defence in depth)
1. **Prisma client extension** (`tenantDb(orgId)`) that injects `orgId` into every `where`/`create` of tenant models and refuses queries without it.
2. **Postgres RLS** on every table with `orgId`: policy `USING (org_id = current_setting('app.org_id')::text)`. Each request runs inside a transaction that first does `SELECT set_config('app.org_id', $1, true)`. Add this as a raw SQL migration after the Prisma migration; test that a query with the wrong `app.org_id` returns zero rows.
3. **Super Admin queries** use a separate `adminDb` (a Postgres role with `BYPASSRLS`, or explicit per-org `set_config`) reachable only from `/api/admin/*`. Every cross-org write is audit-logged.

---

## 4. Repo layout

```
easerp/
  prisma/
    schema.prisma              ← from docs/schema.prisma
    migrations/
    migrations/…_rls.sql       ← RLS policies (raw)
    seed.ts                    ← §14.3
  src/
    app/
      m/…        d/…        admin/…        (auth)/…
      api/v1/…                 ← route handlers (tenant)
      api/admin/…              ← route handlers (platform)
    middleware.ts
    server/
      db.ts  tenantDb.ts  adminDb.ts  ctx.ts  permissions.ts  audit.ts  idempotency.ts
      modules/
        core/      orgs, users, roles, sites, settings, numbering, attachments
        payroll/   workers, attendance, ledger, payouts, rates
        billing/   customers, catalog, challans, bills, payments, tax (GST)
        money/     accounts, txns, funds, links, payables, contracts, categories
        reports/   queries + SQL views
    shared/
      schemas/     Zod schemas per endpoint (request + response)
      money.ts     paise helpers, formatINR, amountInWords
      gst.ts       GSTIN validate, state codes, tax split
      dates.ts     IST-aware date helpers, pay-period math
      api-client/  typed fetch wrappers (used by both clients)
    ui/
      primitives/  shadcn components + tokens
      mobile/      bottom nav, sheet, FAB, big-input, chip groups
      desktop/     sidebar, data-table, side-panel, command palette
      features/    headless hooks per feature (shared logic, no layout)
  docs/  (this spec set)
  e2e/   (Playwright)
```

---

## 5. Users, roles, permissions

**Roles per org** (editable by the Owner; `Role.permissions` is a string list). System roles are seeded for every org:

| Role | Intended person | Permissions (summary) |
|---|---|---|
| **Owner** | The client | everything, incl. settings, roles, voids, `reports:org` |
| **Accountant** | Bookkeeper | all modules except org settings/roles |
| **Supervisor** | Site supervisor | `payroll:attendance`, `payroll:advance`, `money:add_small` (limit), view own sites |
| **Billing clerk** | Billing desk | `billing:*` except void; `money:receive` |
| **Viewer** | Read-only | `*:view` |

Permission strings: `module:action`, e.g. `payroll:view`, `payroll:attendance`, `payroll:advance`, `payroll:pay`, `payroll:rates`, `payroll:void`, `billing:view`, `billing:challan`, `billing:bill`, `billing:payment`, `billing:void`, `money:view`, `money:add`, `money:receive`, `money:transfer`, `money:link`, `money:void`, `reports:org`, `settings:edit`, `users:manage`.

- **Site scoping:** `MembershipSite` rows limit a user to listed sites (empty = all).
- **Super Admin** is not a role in any org. It is a row in `PlatformAdmin`.
- Authorization is checked in the service layer too (not only the handler) for money-affecting actions.
- Audit-log (`AuditLog`): voids, past-day attendance edits, rate changes, role changes, payouts, bill edits, every Super Admin action.

---

## 6. Super Admin (`/admin`)

Always the desktop dashboard layout. Own login with **MFA required**. Not discoverable from the client app.

**Screens**
1. **Overview:** orgs total/active/suspended, new this month, activity (entries/day), plan mix.
2. **Organizations:** table (search, status/plan filters) → row opens an org detail page.
3. **Create organization** (wizard): name + slug → plan → enabled modules → business profile (optional) → first Owner (name, email or phone) → **sends invite**. Seeds: system roles, default categories, default link types ("Paid from", "Refund of", "Related to"), default accounts (Cash in hand), number series, `OrgSettings`.
4. **Org detail:** tabs
   - *Overview* (status, plan, users, last activity)
   - *Modules* (toggle PAYROLL / BILLING / MONEY / REPORTS)
   - *Plan & limits* (max users, max sites)
   - *Users* (list, resend invite, disable)
   - *Settings* (view/edit any org setting for support)
   - *Audit* (that org's log)
   - *Danger* (suspend with reason, reactivate, archive)
5. **Plans:** CRUD (`Plan`).
6. **Platform admins:** add/remove staff, MFA status.
7. **Global audit log** with filters.
8. **Impersonation ("View as org"):** requires a typed reason; creates an `ImpersonationSession`; **read-only by default**; shows a persistent banner; everything done is audit-logged with `actorIsAdmin = true`.

**Rules**
- Super Admin never sees client financial data unless impersonating (aggregate usage counts are fine).
- Suspended org: login works but every request returns a clear "Account suspended" state; data is untouched.
- Business settings (bill template, categories, roles, link types) belong to the client Owner. Super Admin can edit them for support (audited). Platform settings (modules, plan, status) belong only to Super Admin.

---

## 7. Data model

Full model in [`schema.prisma`](schema.prisma) (42 models, validated with Prisma 6). Entity groups:

| Group | Models |
|---|---|
| Platform/auth | `User`, `Session`, `Account`, `Verification`, `PlatformAdmin`, `ImpersonationSession`, `Plan` |
| Tenant core | `Organization`, `OrgSettings`, `OrgModule`, `Role`, `Membership`, `MembershipSite`, `Invite`, `Site`, `AuditLog`, `Attachment`, `NumberSeries`, `IdempotencyKey` |
| Payroll | `Worker`, `WorkerSite`, `WorkerRate`, `Attendance`, `WorkerLedgerEntry`, `Payout` |
| Billing | `Customer`, `CatalogItem`, `Challan`, `ChallanItem`, `Bill`, `BillItem`, `BillChallan`, `Payment`, `PaymentAllocation` |
| Money | `MoneyAccount`, `Category`, `Contract`, `MoneyTxn`, `Fund`, `LinkType`, `TxnLink`, `Payable` |

### 7.1 The one-table rule
Every rupee that moves is a `MoneyTxn`. Payroll advance/payout, customer payment, expense, loan, transfer all write one. Org-wide reports are queries on this table plus module tables.

### 7.2 Which actions create which rows (all in **one DB transaction**)

| Action | Rows written |
|---|---|
| Mark attendance | `Attendance` + upsert `WorkerLedgerEntry(EARNING, attendanceId)` |
| Give advance | `WorkerLedgerEntry(ADVANCE, −)` + `MoneyTxn(OUT, source=PAYROLL)` (+ `TxnLink` rows if funds picked) |
| Payout | `Payout` + `WorkerLedgerEntry(PAYOUT, −)` + `MoneyTxn(OUT)` + slip number from `NumberSeries` |
| Paid bonus | `WorkerLedgerEntry(BONUS, +)`; the money-out happens when it is paid out |
| Record customer payment | `Payment` + `PaymentAllocation[]` + `MoneyTxn(IN, source=BILLING)` + `Fund(CUSTOMER_PAYMENT)` |
| Money in (manual) | `MoneyTxn(IN)` + `Fund(type)` |
| Expense (paid now) | `MoneyTxn(OUT)` + `TxnLink(tracked)` per fund used |
| Expense (pay later) | `Payable` (no txn) |
| Settle a payable | `MoneyTxn(OUT, payableId)` + links; update `Payable.status` |
| Transfer cash ⇄ bank | one `MoneyTxn(TRANSFER, accountId → toAccountId)` |
| Make bill | `Bill` + `BillItem[]` + `BillChallan[]` + challans → `BILLED` + number from series |
| Void anything | set `voidedAt/voidReason/voidedById`, void dependent links; reverse derived effects; audit-log |

### 7.3 Derived values (never stored; services + SQL views)
- **Worker balance** = Σ `WorkerLedgerEntry.amount` (non-voided). To pay now = balance − earnings whose `dueOn` is in the future.
- **Customer balance** = `openingBalance` + active bills + unbilled open challans − Σ payments. Allocation: oldest first unless a bill is chosen; remainder = credit.
- **Fund remaining** = txn.amount − Σ tracked `TxnLink.amount` (parent = txn, non-voided). Fund is finished at 0.
- **Payable remaining** = amount − Σ settling `MoneyTxn.amount`.
- **Account balance** = opening + IN − OUT ± TRANSFER (non-voided).
- Build SQL views for these (`v_worker_balance`, `v_customer_balance`, `v_fund_remaining`, `v_payable_remaining`, `v_account_balance`) in a migration; the dashboard and lists read the views.

### 7.4 Invariants (enforce in services, covered by tests)
- Amounts > 0 on `MoneyTxn`; ledger signs follow the entry type.
- A fund cannot be spent beyond its amount; an expense cannot be covered beyond its amount; no self-links; links never cross orgs.
- Wages payout cannot exceed what is owed (advances may take the balance negative; that is the point).
- `(orgId, bookNo, billNo)` is unique for challans; bill numbers are unique and sequential per series.
- A challan is in at most one active bill; voiding a bill returns its challans to OPEN.
- Attendance `rateSnapshot` and bill `*Snapshot` JSON are frozen at write time.
- Editing amounts of a linked transaction is blocked (void and re-enter).

---

## 8. Module behaviour (condensed; the module specs hold the detail)

### 8.1 Payroll
Per-worker running ledger; pay cycles per site assignment (daily/weekly/monthly; org week-end day); rates per worker per site with effective-from history; overtime = `rate ÷ hoursPerDay × multiplier`; site-wise attendance marking (Present/Half/Absent, mark-all, same-as-yesterday, site-closed, back-dated, double-site warning, save-and-finish-later keeps PENDING); worker profile (Overview/Attendance/Statement/Details); payout options (due / full / custom) with pay slip; reports by period. → [PAYROLL-SPEC.md](PAYROLL-SPEC.md)

### 8.2 Billing
Challan (book no + bill no, duplicates blocked, last-rate memory per customer) → editable-preview bill (GST tax invoice or simple; CGST+SGST vs IGST from supplier state vs place of supply; HSN summary; amount in words; 3 copy labels; templates Classic/Modern/Compact) → payments applied oldest-first or to a specific bill → customer statement and aging (0 / 1–15 / 16–30 / 30+). GSTIN validated live; state and PAN read from it. → [BILLING-SPEC.md](BILLING-SPEC.md)

### 8.3 Money, funds and expenses
Accounts (cash/bank), categories, contracts. **Every money-in = a Fund** (auto-named "Instalment N" when a contract already has funds). Expenses pick funds: oldest with balance pre-selected, auto-spill to the next fund, tap to change, blank = general funds. Pay-later creates a Payable; paying it is a normal expense. Transfers are not income or expense. Fund trace is the generic `TxnLink` (types per org, tracked or plain). Transaction list chips: Traced / Partly / Not traced; Contract page: received / spent / left by category. → [EXPENSES-SPEC.md](EXPENSES-SPEC.md)

### 8.4 New entry (the primary action)
One sheet (mobile bottom sheet, desktop centred dialog), two tabs: **Money out** and **Money in**. Amount first, chips next, Save always visible, "Save and add another", **7-second undo** (voids). Worker pay (advance / wages prefilled with due), credit-purchase settlement, customer payment applied to bills, smart category defaults. The button label is a single constant `ENTRY_NAME = "New entry"`. → [QUICK-ENTRY.md](QUICK-ENTRY.md)

---

## 9. API design (`/api/v1`, JSON, same for both clients)

Conventions:
- REST, plural nouns, Zod-validated; responses `{ data, meta? }` or `{ error: { code, message, fields? } }`.
- **BigInt paise are sent as strings** (`"250000"`); clients convert with `shared/money.ts`.
- Dates are ISO `YYYY-MM-DD` (IST business dates) or full ISO timestamps for events.
- **Idempotency:** every POST that moves money requires `Idempotency-Key`; replays return the stored response.
- Pagination: cursor (`?cursor=&limit=`); filters are query params.
- Errors map from domain errors (`FUND_EXHAUSTED`, `OVERPAY`, `DUPLICATE_CHALLAN`, `PERIOD_LOCKED`, `MODULE_DISABLED`, `ORG_SUSPENDED`, …).

| Area | Endpoints |
|---|---|
| Session | `GET /me` · `POST /me/active-org` |
| Core | `GET/PATCH /org/settings` · `CRUD /sites` · `CRUD /roles` · `GET/POST /members`, `POST /invites` · `POST /attachments/sign` · `GET /audit` |
| Payroll | `CRUD /workers` · `GET/PUT /workers/:id/sites` · `POST /workers/:id/rates` · `GET /attendance?site=&date=` · `PUT /attendance/bulk` · `GET /workers/:id/ledger` · `POST /workers/:id/advances` · `POST /workers/:id/bonuses` · `POST /workers/:id/corrections` · `POST /workers/:id/payouts` · `POST /ledger/:id/void` · `GET /payroll/due` · `GET /payroll/summary` |
| Billing | `CRUD /customers` · `GET /customers/:id/statement` · `CRUD /catalog` · `CRUD /challans` · `POST /challans/:id/void` · `POST /bills` · `GET/PATCH /bills/:id` · `POST /bills/:id/void` · `GET /bills/:id/pdf` · `POST /payments` · `POST /payments/:id/void` · `GET /billing/aging` · `GET /billing/summary` |
| Money | `CRUD /accounts` · `CRUD /categories` · `CRUD /contracts` · `GET /txns` · `POST /txns` (in/out) · `POST /transfers` · `POST /txns/:id/void` · `GET /funds` (with remaining) · `GET /funds/:id/statement` · `CRUD /link-types` · `POST /txn-links` · `POST /txn-links/:id/void` · `CRUD /payables` · `POST /payables/:id/pay` |
| Entry | `POST /entries` (the New-entry form: one endpoint that routes to the right service by `kind`) |
| Reports | `GET /reports/dashboard` · `/reports/money` · `/reports/payroll` · `/reports/billing` · `/reports/gst` · `/reports/funds` · export `?format=pdf\|xlsx` |
| Platform (`/api/admin`, platform admins only) | `CRUD /orgs` · `POST /orgs/:id/suspend`, `/reactivate` · `PUT /orgs/:id/modules` · `CRUD /plans` · `GET/POST /admins` · `POST /impersonate` · `GET /audit` · `GET /stats` |

OpenAPI: generate from the Zod schemas (e.g. `zod-to-openapi`) and publish at `/api/docs` in non-production.

---

## 10. Client feature matrix and routes

### 10.1 What exists where

| Feature | Mobile | Desktop | Notes |
|---|---|---|---|
| New entry (money in/out) | ✅ primary | ✅ dialog | Same `/entries` endpoint |
| Mark attendance (site-wise) | ✅ primary | ✅ muster grid | Mobile = 3-step flow, desktop = month grid |
| Worker pay: advance / wages | ✅ | ✅ | |
| Add challan | ✅ (+ photo from camera) | ✅ | |
| Make bill (editable preview) | ⚠️ simplified (pick challans, preview, save/share) | ✅ full editor | |
| Record customer payment | ✅ | ✅ | |
| Customers / workers lookup + profile | ✅ light | ✅ full | |
| **Dashboard** (cash, receivable, payable, trends) | ❌ (only "See summary" page) | ✅ | |
| Transactions table (filters, bulk, export) | ✅ simple list | ✅ data-table | |
| Fund trace / contract pages | ✅ read | ✅ full | |
| Link / unlink transactions | ❌ | ✅ | |
| Reports, GST report, exports | ❌ | ✅ | |
| Settings (org, templates, roles, categories) | ❌ | ✅ | Owner only |
| Users & roles | ❌ | ✅ | |
| Super Admin | ❌ | ✅ (`/admin`) | |

This table is the contract: change it only deliberately.

### 10.2 Route maps (public URL → page file)

| URL | Mobile page | Desktop page |
|---|---|---|
| `/` | Home: greeting, 3 module tiles, floating New entry, "See summary" | Dashboard: modules bar + KPI cards + latest transactions + needs-attention |
| `/summary` | numbers page | redirect `/` |
| `/payroll` | module home (Mark attendance · Search worker) | workers table + due list |
| `/payroll/attendance` | 3-step flow | muster grid by site/month |
| `/payroll/workers/[id]` | tabbed profile | profile + side statement panel |
| `/billing` | module home | customers table + aging |
| `/billing/challans/new` | 3-step | form |
| `/billing/bills/new` | simplified | full editable-preview editor |
| `/billing/bills/[id]` | view/share | view + actions |
| `/money` | module home | accounts + transactions |
| `/money/txns` | list | data-table |
| `/money/funds/[id]` | statement | statement + trace |
| `/reports/*` | not available → fallback | reports |
| `/settings/*` | not available → fallback | settings |
| `/admin/*` | not available (desktop only) | super admin |

### 10.3 Fallbacks
If a page has no counterpart for the current client, middleware rewrites to `/m/_unavailable` (mobile: "This is a desktop feature. Open on a computer", with a share-link button) or, for the rarer desktop-missing case, to the closest desktop page. Simple mode (org setting) hides Payroll and Billing tiles on mobile Home.

---

## 11. UI and design system

**Principles:** clean, calm, fast. Money screens must feel trustworthy. Large numerals, clear hierarchy, no clutter. Reference visuals: the screens in `prototype/` (spacing, flows, copy). Rebuild them with the real stack.

**Tokens** (CSS variables, Tailwind v4 `@theme`): one neutral scale, one brand accent (default teal), semantic colors (success/warning/danger/info), radius scale, elevation scale. Light and dark. Money-in = green, money-out = red/orange, used consistently and never alone (always with sign/icon for accessibility).

**Mobile rules**
- Single column, 16px gutters, minimum 44px tap targets, bottom navigation, bottom sheets for forms.
- Floating **New entry** button bottom-centre on every screen except multi-step flows with their own bottom button.
- Numeric keypad for amount (`inputmode="decimal"`), chips instead of dropdowns, big Save button above the safe area.
- No tables; use cards and lists. Pull-to-refresh optional.

**Desktop rules**
- Left sidebar (modules), top bar (org switcher, search/command palette `⌘K`, user menu).
- Data tables with sticky headers, column filters, saved views, keyboard navigation, bulk actions, CSV/PDF export.
- Side panels (sheet from right) for detail without losing list context; dialogs for New entry.
- Dashboard widgets: cash and bank balances, to receive, workers to pay, payables, latest transactions, today, needs attention (list is configurable; defaults: untraced expenses, overdue customers, workers with big dues).

**Shared components** (`ui/primitives`): Button, Input, AmountInput (INR formatting, paise-safe), Select/Combobox, Chip group, DatePicker (Today/Yesterday/Other), Dialog/Sheet, Toast with Undo, Badge, Skeleton, EmptyState, ConfirmVoid (requires reason).

**Quality bar:** Lighthouse mobile ≥ 90 on Home; WCAG AA contrast; focus states; keyboard operable on desktop; skeletons not spinners; optimistic UI only where voiding makes undo safe.

---

## 12. Cross-cutting

### 12.1 Money, dates, numbers
- `shared/money.ts`: `toPaise("1234.50")`, `formatINR(paise)` with Indian grouping (₹12,34,567.50), `amountInWords(paise)` ("Rupees … Only"). Never use floating point for money.
- Business dates are calendar dates in **Asia/Kolkata** (`@db.Date`); timestamps are UTC.
- Financial year starts 1 April (used for bill number reset and GST reports).

### 12.2 Void, don't delete
UI wording "Void" with a mandatory reason. Voided rows stay visible (struck through), excluded from derived values, and their links are voided.

### 12.3 Audit
`audit.log({ action, entityType, entityId, before, after, reason })` called from services for every sensitive action; Super Admin actions and impersonated actions are flagged.

### 12.4 Files
Client asks `POST /attachments/sign`, uploads straight to storage, then sends the `attachmentId`. Max 10 MB, images and PDF only; thumbnails generated in a job.

### 12.5 PDFs
Bill (3 templates × accent colour × copy label), pay slip, customer statement, fund statement, worker statement. Rendered server-side from the same React components as the on-screen preview (print CSS), queued via pg-boss for large exports.

### 12.6 Security
RLS + tenant client (§3.4), HTTP-only secure cookies, CSRF-safe (same-site + origin check), rate limiting on auth and write endpoints, Zod on all input, output never leaks other-org ids, encrypted backups, daily backup with a tested restore, secrets only via env. MFA for Super Admin. Content Security Policy.

### 12.7 Performance
Server components for read-heavy pages; lists paginated by cursor; dashboard numbers from SQL views with indexes in the schema; avoid N+1 in ledger and statement queries (aggregate in SQL).

---

## 13. Money and ledger specifics (to prevent classic bugs)

### 13.1 BigInt in JSON
Prisma returns `BigInt`. Add a response serializer that converts `BigInt` → string at the route boundary; parse back with `BigInt(str)`. Never `Number()` paise above 2^53 (not expected, but keep the rule).

### 13.2 Allocation algorithms (write as pure functions with tests)
- **Fund spill:** given an expense amount and funds ordered by `date asc` with remaining > 0, produce `[(fundId, amount)]`; leftover → "general funds".
- **Customer payment apply:** oldest-first across (opening balance → challans/bills by date); specific-bill mode applies there first, remainder oldest-first; leftover = credit.
- **Wage payout cap:** `maxWages = max(0, toPayNow)`; advances unaffected.
- **Worker earning due date:** daily = that date; weekly = next org week-end day on/after the date; monthly = month end.

### 13.3 Concurrency
All money writes in one transaction at `SERIALIZABLE` or with `SELECT … FOR UPDATE` on the fund/series rows being consumed. Bill and slip numbers come from `NumberSeries` via an atomic `UPDATE … RETURNING`.

---

## 14. Environment and database setup

### 14.1 Env vars (`.env.example` to be created)
```
DATABASE_URL=postgresql://USER:PASSWORD@HOST:5432/easerp?schema=public   # pooled
DIRECT_URL=postgresql://USER:PASSWORD@HOST:5432/easerp                   # direct, migrations
APP_URL=http://localhost:3000
AUTH_SECRET=                      # random 32+ bytes
S3_ENDPOINT= S3_REGION= S3_BUCKET= S3_ACCESS_KEY_ID= S3_SECRET_ACCESS_KEY=
SMTP_URL=  (or RESEND_API_KEY=)   # invites + email OTP
SMS_PROVIDER_KEY=                 # phone OTP (optional in v1)
SENTRY_DSN=
SUPERADMIN_BOOTSTRAP_EMAIL=       # first platform admin, used by seed
```

### 14.2 Commands
```bash
pnpm install
pnpm prisma migrate dev          # creates tables from schema.prisma
pnpm prisma db execute --file prisma/migrations/rls.sql   # RLS (or included as a migration)
pnpm prisma db seed              # roles, defaults, first super admin
pnpm dev
```

### 14.3 Seed
- First `PlatformAdmin` from `SUPERADMIN_BOOTSTRAP_EMAIL`.
- Two `Plan`s (e.g. `starter`, `growth`).
- A **demo organization** with realistic data (workers, sites, customers, challans, bills, funds, expenses) for development and e2e; never created in production.
- Per-org defaults (run by the create-org service, not only the seed): system roles, `LinkType` ("Paid from" tracks amount, "Refund of", "Related to"), `Category` list (Materials, Fuel, Transport, Rent, Tools & repairs, Food & tea, Electricity, Payroll [system], Other), `MoneyAccount` "Cash in hand", `NumberSeries` (BILL, PAYSLIP), `OrgSettings`, `OrgModule` rows from the plan.

---

## 15. Testing

- **Unit (Vitest), heaviest here:** paise math, amount-in-words, GST split, pay-period/due-date math, fund spill, payment apply, worker balance, overtime, number series.
- **Integration (Vitest + test Postgres):** every service against a real database: invariants in §7.4, void cascades, RLS isolation (second org must see nothing), idempotent replays, concurrent spends on one fund.
- **E2E (Playwright), run at 390×844 and 1440×900:** log in; create entry (out/in); mark attendance; pay worker; add challan → make bill → record payment; fund trace; void with undo; Super Admin creates an org and the invited Owner logs in; suspended org is blocked; module disabled hides tiles and blocks API.
- **Middleware tests:** UA/cookie matrix → correct rewrite; missing counterpart → fallback; `Vary` headers present.
- CI: lint, typecheck, unit + integration, e2e on PR; migrations checked against a blank DB.

---

## 16. Build phases (each ends with something demonstrable)

1. **Foundation:** repo, Tailwind/shadcn tokens, Prisma schema + migrations + RLS, auth, `getCtx`, tenant client, audit, idempotency, middleware + both shells (empty pages), CI.
2. **Super Admin:** orgs CRUD, create-org wizard with seeding, modules, plans, invites, suspend, impersonation, audit view.
3. **Money core:** accounts, categories, contracts, txns, funds, links, payables, transfers; New entry (mobile sheet + desktop dialog); transactions list/table; fund statement.
4. **Payroll:** workers, sites, rates, attendance (mobile flow + desktop grid), ledger, advances/bonuses/payouts + slips, worker pages, payroll summary.
5. **Billing:** customers, catalog, challans, bill editor (GST + simple, templates, PDF), payments → funds, statements, aging.
6. **Desktop dashboard and reports:** KPI widgets from SQL views, org report, GST report, exports.
7. **Hardening:** roles/site scoping UI, settings screens, backups, rate limits, performance, accessibility, security review, production deploy docs (shared and dedicated-DB modes).

**Definition of done per feature:** services + tests, API documented, both client pages present or an explicit entry in §10.1 saying why not, void and audit behaviour verified, e2e path added.

---

## 17. Assumptions and open items

Assumptions used above (change only with the owner's say-so):
- Phone/email OTP is the login method for staff; password optional. Super Admin uses email + password + TOTP.
- Tablets get the desktop client.
- Dedicated-database-per-client deployments reuse the same code and migrations; documented in phase 7, not built first.
- Subscription billing of our own clients is out of scope; `Plan` and `Organization.status` leave room for it.
- Offline mode, Hindi/i18n, bulk import and e-invoice/e-way-bill generation are out of scope for v1.

Open (the builder should ask the owner before phase 4/5):
1. Should wages payment also generate a pay slip every time, or only when asked? (Schema supports both; default: always generates `Payout` + slip number.)
2. Which numbers should the desktop "needs attention" list show first each morning?
3. Bill numbering: one series, or reset each financial year (e.g. `2026-27/0001`)? (Schema supports both via `NumberSeries.resetYearly`.)
4. Confirm sample HSN codes and GST rates with the client's CA before launch.
5. Challan book number: text or numeric? (Stored as text; unique together with bill number per org.)
