# Easerp – Architecture Proposal (v0.3, for review)

v0.3: fund-trace generalized into optional many-to-many `transaction_links` with org-defined `link_types`.

Multi-tenant ERP web app (English only, online only). First customer: a local multi-line business. Built from day one so the **same codebase can be sold to other businesses**. Modules: Payroll, Billing, Expenses & Funds, with role-based access and a unified admin report.

Changes from v0.1 (based on your answers): casual workers removed (walk-in money = an advance), bonuses added, each module owns its own identity tables, GST simplified to template billing, fund-trace resolved at entry time, challan book + bill numbers, SaaS-first tenancy, offline/i18n/import dropped from scope.

---

## 1. Core idea

**Every rupee that moves is one row in a single `money_transactions` table.**
Payroll payments, customer receipts and expenses all write to it. Each module keeps its own business tables; money movement is shared.

- Admin's whole-organization report = queries on one table.
- "This ₹190K came from X, how was it spent?" = links between rows in that table (section 5.3).
- Cash/bank balances stay consistent.

Money = **integer paise**, never floats. Financial rows are **never deleted/edited in place**; corrections are reversal entries (audit trail).

---

## 2. Modules

| Module | Scope (MVP) |
|---|---|
| **Core** | Organizations, users, roles/permissions, sites, audit log, attachments |
| **Payroll** | Workers, attendance, rates, advances, bonuses, payouts, per-worker ledger |
| **Billing** | Customers, challans (book/bill no.), simple template bills, credit/dues, receipts |
| **Money & Expenses** | Accounts (cash/bank), inflows, expenses, fund-trace |
| **Reports** | Per-module reports + org-wide admin dashboard |

Later modules plug into the same core (Purchases with its own `suppliers`, Inventory, etc.).

---

## 3. Architecture

```
 Browser (responsive web app)
        │ HTTPS
 ┌──────▼──────────────────────────────┐
 │ Next.js (TypeScript) – UI + API      │
 │  modules/core | payroll | billing |  │  Modular monolith: a module owns its tables;
 │  money | reports                     │  cross-module calls only via service interfaces
 └──────┬───────────────┬──────────────┘
   PostgreSQL       Object storage       Job queue
   (org_id + RLS)   bill photos, PDFs    PDF generation, report jobs
```

- **Modular monolith** (one deploy, clean boundaries, splittable later).
- **PostgreSQL**, `org_id` on every row, **Row-Level Security** enforces tenant isolation.
- **TypeScript**, Next.js, Drizzle/Prisma, Zod, Tailwind + shadcn/ui. English UI, INR formatting.
- Auth: email or phone OTP via a managed library.
- Online only: no offline sync complexity.

### Selling to multiple businesses (SaaS-first)
- Tenancy is built in from the first migration: `organizations`, `memberships`, `org_id` everywhere, RLS.
- **Two deploy modes from the same code**, chosen by config:
  1. **Shared** – many orgs in one deployment/database (cheapest, default).
  2. **Dedicated** – one deployment + database per client (for clients who want isolation); same code, same migrations.
- Per-org settings: business name/logo, bill template, bill number series, enabled modules (feature flags, so you can sell modules separately), currency/locale defaults.
- Self-serve or admin-created onboarding: create org → first user becomes Owner → invite members.
- Subscription/billing of *your* customers is a later add-on; schema leaves room (`org.plan`, `org.status`).

---

## 4. Users & permissions

- **Membership** = user ↔ org with a **role**.
- Roles are sets of `module:action` permissions, e.g. `payroll:view`, `payroll:pay`, `billing:create_bill`, `money:view`, `reports:org`.
- Defaults: **Owner/Admin** (all + org report), **Accountant**, **Site Supervisor** (attendance, advances), **Billing Clerk**, **Viewer**. Orgs can edit/create roles.
- Optional site scoping (a supervisor sees only their sites).
- `audit_log` for every sensitive action (who/what/before/after/when).

---

## 5. Domain design

### 5.0 Identities: each module has its own tables
No shared "parties" table. Instead:
- Payroll → `workers`
- Billing → `customers`
- Purchases (later) → `suppliers`

A person who is both (customer *and* supplier, or worker *and* customer) is handled by an **optional link**: `identity_links (org_id, a_type, a_id, b_type, b_id)`. It is never required; modules work fully without it. `money_transactions` also carries an optional counterparty reference (`counterparty_type`, `counterparty_id`), so reports can group money by person when a link/reference exists.

### 5.1 Payroll
Two worker kinds (just a **pay cycle** setting):
- `own` – paid **weekly**
- `contract` – paid **daily**, usually working on different sites

Walk-in "give me some money today" is not a separate kind of worker: it's an **advance** on that worker's payroll record.

Tables:
- `workers` (org_id, name, phone, kind, pay_cycle, active)
- `worker_rates` (worker_id, site_id?, rate, effective_from) → **rates differ per worker, optionally per site**; the rate is snapshotted onto each attendance row.
- `sites` (org_id, name)
- `attendance` (worker_id, site_id, date, units [1 / 0.5 / ...], rate_snapshot, amount)
- `payroll_entries` (worker_id, date, **type: advance | bonus**, amount, note) – advance = money given now, to be recovered; bonus = extra earning, not recovered.
- `payouts` (worker_id, period_start, period_end, gross_earned, bonuses, advances_recovered, net_paid)
- Each money-out (advance given, bonus paid, payout) creates a `money_transactions` row.

Worker ledger (derived):
`balance = earned + bonuses − advances − payouts paid`
- Positive = we owe the worker; negative = worker has an unrecovered advance.
- At payout time the system proposes: *earned − outstanding advances = net pay*; the user can adjust how much advance to recover (partial recovery allowed). **No other deductions.**

### 5.2 Billing (simple)
- `customers` (org_id, name, phone, address, notes) – saved profile so you don't retype. Profile page = all challans, bills, payments, outstanding.
- **Challans (paper bills)**: `challans (customer_id, book_no, bill_no, date, items/amount, photo, status)` – both **book number and bill number** are recorded exactly as on the paper; unique per org on `(book_no, bill_no)`.
  - `challan_items (name, qty, rate, amount)` (amount-only entry also allowed for speed).
  - status: `open | billed | paper_only`.
- **Bill (the formal one)**: `bills (customer_id, bill_no [org series], date, total, template_id, status)` + `bill_items`.
  - **No GST engine.** Bills are plain: customer details, line items, total, with org-selected **template** → PDF. Optional free-text fields (e.g. GSTIN, tax note) can be printed if the org wants them. Real tax logic can be a later, separate module.
  - Flow: pick customer → "create bill" → tick open challans (or add items manually) → fill/adjust → generate PDF. Target: a few taps.
  - `bill_challans` links the challans a bill consolidates (a challan belongs to at most one bill).
- **Payments**: `receipts (customer_id, amount, mode, date)` → creates a money-in transaction. `receipt_allocations (receipt_id, bill_id | challan_id, amount)` supports partial payments, credit (due) tracking, and advance payments. Status derives from allocations: `unpaid → partial → paid`; unallocated receipt = customer credit.

### 5.3 Money, expenses & fund-trace
- `accounts` (cash / bank / wallet, opening balance)
- `categories` (hierarchical)
- `money_transactions` (`org_id, account_id, direction in|out, amount_paise, date, category_id, counterparty_type?, counterparty_id?, site_id?, source_type, source_id, note, attachment, reversed_by?`)
- `expenses` (entered manually; creates a money-out row). Incoming money not from billing (e.g. "₹50K came from some business") is a manual `inflow`.

**Transaction links (generic, optional, many-to-many), which also power fund-trace:**

Any transaction can be linked to any other transaction in the same org. A link says "child relates to parent" (e.g. an expense *paid from* an inflow, a refund *of* an expense, an advance *against* a payout).

`link_types` (per organization, managed as a list in settings; no free text):
`id, org_id, name ("Paid from", "Refund of", ...), tracks_amount (bool), active`

`transaction_links`:
`id, org_id, parent_txn_id, child_txn_id, link_type_id, amount_paise (nullable), note, created_by, voided_at`

- **Many-to-many**: one parent → many children, one child → many parents (an expense paid from two inflows = two rows).
- **Optional**: no link needed for any transaction to be valid.
- **Chains**: a child can be a parent of another link (inflow → payout → refund); walked with a recursive query.
- **Amount**: required when the link type has `tracks_amount = true` (fund-trace). Null for plain "related to" links.
- **Rules**: no self-links; both transactions in the same org; for amount-tracking links Σ child amounts of a parent ≤ parent amount, and Σ parent amounts of a child ≤ child amount; links are voided (`voided_at`), never deleted.
- **Fund-trace UX (resolved at entry time)**: on any money-out form the user may pick one or more inflows with remaining balance (partial/split allowed; oldest-with-balance pre-filled). Blank = "general funds".
- **Views**: from an inflow → all linked children + **unspent remainder** + an "untraced" warning for entries without a source; from an expense → the inflow(s) that funded it. Shareable/exportable as PDF.
- Counterparty (customer/worker) and note stay as fields on the transaction, not links.
- Replaces the earlier `fund_allocations` table.

### 5.4 Reporting
- Per-module: worker balances/advances, customer outstanding & aging, expense by category/site, fund-trace per inflow.
- **Org dashboard** (`reports:org`): income vs expense, cash/bank balances, receivables, worker payables, per-site cost, all from `money_transactions` + module tables.
- Heavy reports via SQL views/materialized views + background jobs; export to PDF/Excel.

---

## 6. Data model overview

```mermaid
erDiagram
  ORG ||--o{ MEMBERSHIP : has
  USER ||--o{ MEMBERSHIP : joins
  ORG ||--o{ SITE : has
  ORG ||--o{ WORKER : employs
  WORKER ||--o{ WORKER_RATE : has
  WORKER ||--o{ ATTENDANCE : logs
  WORKER ||--o{ PAYROLL_ENTRY : "advance/bonus"
  WORKER ||--o{ PAYOUT : receives
  ORG ||--o{ CUSTOMER : has
  CUSTOMER ||--o{ CHALLAN : receives
  CUSTOMER ||--o{ BILL : billed
  BILL ||--o{ BILL_CHALLAN : bundles
  CHALLAN ||--o{ BILL_CHALLAN : in
  CUSTOMER ||--o{ RECEIPT : pays
  RECEIPT ||--o{ RECEIPT_ALLOCATION : settles
  ORG ||--o{ ACCOUNT : holds
  ACCOUNT ||--o{ MONEY_TXN : records
  PAYOUT ||--|| MONEY_TXN : creates
  PAYROLL_ENTRY ||--|| MONEY_TXN : creates
  RECEIPT ||--|| MONEY_TXN : creates
  EXPENSE ||--|| MONEY_TXN : creates
  MONEY_TXN ||--o{ TRANSACTION_LINK : "is parent of"
  MONEY_TXN ||--o{ TRANSACTION_LINK : "is child of"
  LINK_TYPE ||--o{ TRANSACTION_LINK : classifies
  ORG ||--o{ LINK_TYPE : defines
  WORKER }o--o{ CUSTOMER : "optional identity_link"
```

---

## 7. Cross-cutting

- Every money-affecting action = **one DB transaction** (record + money_txn + allocations).
- No hard deletes; void/reverse. Optional period lock ("close the week").
- Attachments: photos of paper bills/receipts in object storage.
- Idempotency keys on create endpoints (no double-posted payments on double-click/retry).
- Security: RLS, encrypted at rest, daily backups with a tested restore, rate limiting.
- Observability: structured logs, Sentry, uptime checks.
- Tests: heaviest on ledger/allocation math; integration per module; a few e2e flows.

---

## 8. Phases

1. **Foundation**: org/tenancy, auth, roles, sites, audit log, accounts, money_transactions.
2. **Payroll**: workers, rates, attendance, advances/bonuses, payouts, ledger.
3. **Billing**: customers, challans, template bills + PDF, receipts, dues.
4. **Expenses + fund-trace**, then **org dashboard**.
5. Multi-tenant polish: onboarding flow, per-org templates, module flags, dedicated-deploy docs.

---

## 9. Remaining open questions

1. **Attendance unit**: only full/half day, or also hours/overtime?
2. **Weekly payout**: which weekday does the week start/end? One fixed day for the whole org?
3. **Advance recovery**: auto-net at payout (editable) as proposed in 5.1, or fully manual?
4. **Bills**: what does a bill template need (logo, address, terms, bank details, signature)? Do you have a sample bill? One number series or per-year reset (e.g. 2026-27/001)?
5. **Challan**: is the book number a text/number? Is the bill number unique across books or only within a book (affects the unique key)?
6. **Fund-trace UX**: when no inflow has been entered yet but money is spent, is "general funds" acceptable, or must an expense always be tied to a source?
7. **Dedicated deploys**: do you expect clients to want their own database/domain, or is shared hosting with per-org login enough at the start?
