# Terminology: industries, wording packs and languages (plan, not built yet)

Goal: sell the same product to different industries by changing **only the words** (Site, Worker, Challan…), and leave room for a second language (Hindi).

## 1. What we found (the inventory)

Counts are screen files in `src/app`, `src/features`, `src/ui` / server and shared files / total occurrences. "Industry-specific" is how likely the word is to confuse a non-construction business.

### A. Core nouns (these need an industry pack)

| Term now | Screens | Server | Hits | Where it shows |
|---|---|---|---|---|
| **Site / Sites** | 38 | 12 | 67 | Nav "Sites", attendance (pick a site), worker assignment and rates, settings, reports, dashboard, validation messages, "Powai Site" style labels |
| **Worker / Workers** | 24 | 6 | 46 | Payroll lists and detail, attendance, "Worker not listed", worker ledger, summary, errors |
| **Challan / Challans** | 14 | 5 | 41 | Billing nav, "Add challan", challan list/new/detail, bill-from-challans, challan numbers, PDF/share text |
| **Contract / Contracts** | 14 | 3 | 32 | Money > Contracts, tagging funds to a contract, entry form "New contract name" |
| **Fund / Funds** | 26 | 11 | 63 | "Money in" becomes a fund, "Paid from", Funds screens, dashboard "Funds left", entry form |
| **Customer / Customers** | 27 | 11 | 46 | Billing nav, bills, statements, payments (fine for most, "Client" for services) |
| **Payroll** | 25 | 5 | 37 | Module name, nav, tabs, permissions, plan modules |
| **Payables / "To pay"** | 6 | 7 | 24 | Money > "To pay", credit purchases |
| **Supplier / vendor words** | few | few | few | Payables copy |

### B. Payroll vocabulary (mostly fine, but pack-able)

Attendance (15 / 3 / 20), Advance (16 / 1 / 24), Bonus (6 / 1 / 17), Overtime (9 / 1 / 12), Pay slip (2 / 2 / 9), Wages (3 / 1 / 4), Payout / Pay out (4 / 0 / 4), Cash returned (4 / 0 / 5), Guest / "Worker not listed" (2 / 1 / 7), Pay cycle Daily/Weekly (3 / 0 / 3).

### C. Money vocabulary

Expenses, Money in / Money out, Move cash (6 / 0 / 9), Transactions, Accounts, Categories, Link types ("Paid from", "Refund of", "Related to").

### D. Tax and region words (not an industry thing: these belong to a country or tax setting)

GSTIN (22 / 9 / 70), HSN (8 / 2 / 22), GST invoice, reverse charge, place of supply, CGST/SGST/IGST, ₹ and Indian digit grouping, "Tax invoice" PDF wording.

### E. Words that live in data, not in screens

- **Seeded for every new firm** (`src/server/modules/core/org-defaults.ts`): expense categories (Materials, Fuel, Transport, Rent, Tools & repairs, Food & tea, Electricity, Other, Payroll), link types, cash account name "Cash in hand", number series prefixes (`INV-`, `PS-`).
- **System roles** (`src/server/permissions.ts`): Owner, Accountant, Supervisor, **Billing clerk**, Viewer.
- **Plans and module names** shown to Super Admin: Payroll, Billing, Money, Reports.
- **Permission labels** on the Roles screen (payroll:attendance, billing:challan…).

### F. Text that is produced on the server

Validation and error messages (e.g. "Set a rate for {worker} at this site", "No rate is set for {worker} on this date", "A site with that name exists", "Your plan allows N sites"), bill and share text (WhatsApp/email wording), PDF labels, dashboard attention items ("N expenses not traced to a fund"), reports headings, CSV headers. About 17 server files carry such strings.

### G. Other places to sweep

Command palette entries, empty-state hints, toasts, page titles, the explainer docs and README, test data names.

## 2. Proposed design

**Industry** is a new thing Super Admin manages, kept deliberately small:

- New table `Industry`: `id`, `key`, `name`, `terms` (JSON: term key to words, per language), `categories` (the starter expense categories), optional starter roles wording.
- `Organization.industryId` (set when Super Admin creates the firm; changeable later; a new firm of the same client starts with the primary firm's industry).
- First industry, **Construction & contracting**, holds exactly today's wording, so nothing changes for current firms. Migration backfills every firm to it.
- Super Admin gets one new screen, **Industries**: list, create, rename terms in a simple table (one row per term, one column per language). No other config.

**Terms** are a fixed list of keys in code (`site`, `worker`, `challan`, `contract`, `fund`, `customer`, `payroll`, `payables`…), each with singular and plural. Screens never hard-code them: they use `useTerms()` on the client and `ctx.terms` on the server, e.g. `terms.site.plural`. Sentences use placeholders so grammar stays in one place.

**Languages** (Hindi later) use the same resolver: wording = industry terms for the user's language, else industry terms in English, else the built-in default. A user-level language setting is added when Hindi arrives; today everything is `en`. Moving the rest of the UI strings into message files (`en`, later `hi`) is a separate, larger step; the term keys are designed to slot into those messages.

**Region (tax) is separate from industry:** GST/HSN and ₹ stay as they are and later become a country setting, so an industry pack never has to repeat tax words.

### Suggested packs to start with (names are yours to change)

| Term | Construction (today) | Manufacturing | Retail and trading | Services |
|---|---|---|---|---|
| Site | Site | Plant / Unit | Store | Location |
| Worker | Worker | Operator | Staff | Team member |
| Challan | Challan | Delivery challan | Delivery note | Work order |
| Contract | Contract | Job order | Order | Project |
| Fund | Fund | Fund | Fund | Fund |
| Customer | Customer | Customer | Customer | Client |

("Fund" is our own traceability idea; we may want a plainer word such as "Money received" in every pack.)

## 3. Work, in order

1. Add `Industry` and `Organization.industryId` (migration plus backfill), with Construction holding today's words.
2. Add the term list, the `useTerms()` and server `terms` helpers, and a test that fails if a screen hard-codes a listed word.
3. Replace the hard-coded words screen by screen (mobile, desktop, server messages, PDF and share text).
4. Super Admin: choose the industry when creating a firm; Industries screen to edit terms.
5. Seed categories and role wording per industry.
6. Later: Hindi (message files and a user language setting), then a country/tax setting for GST.
