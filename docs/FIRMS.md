# Firms: one client, up to three separate firms

A **client** is a customer of ours. A client can run up to **3 firms**. Each firm is a completely separate business inside the app: its own GSTIN and business details, workers, customers, bills and bill numbers, funds and expenses, settings and roles. There are no combined reports across firms.

The first firm a client has is its **Primary** firm.

## Who can do what

| Who | Can |
|---|---|
| **Owner of the primary firm** (the client admin) | Add firms (no need to ask Super Admin), rename them, and manage every firm's team from one place: add a person from another firm, change a role, turn access on or off, invite someone new. Works from whichever firm they are currently signed into. |
| Owner of an additional firm | Runs that firm like any Owner (settings, team through the normal Team page). Cannot add firms. |
| Anyone else | Works in the firms they belong to; can switch between them. |
| **Super Admin** | Everything: create a client with its primary firm, add a firm to an existing client (up to the limit), change a client's name or firm limit (1 to 3), manage any firm's team and settings, suspend or archive a firm. |

## How it is built

- `Organization` is still the tenant: every business table is scoped by `orgId`, so firms are isolated exactly like organizations always were.
- New table `Client` (`maxFirms`, 1 to 3) and two new columns on `Organization`: `clientId` and `isPrimary`. The migration `client_and_firms` created one client per existing organization and marked it primary.
- Hard cap: `MAX_FIRMS = 3` in `src/shared/firms.ts`. A client's own `maxFirms` can be lower, never higher. Archived firms do not count toward the limit.
- A new firm gets all the usual starting setup (roles, categories, cash account, bill numbering from 1) and **starts with the primary firm's plan and enabled modules**. The person who created it becomes its Owner.
- A person can belong to several firms (one login) and switches between them with the firm switcher (`POST /api/v1/switch-org`).

## API

Client side (`/api/v1`):
- `GET /firms` list (all firms for the client admin, otherwise the ones you belong to), plus the cap
- `POST /firms { name }` add a firm (client admin only)
- `PATCH /firms/:id { name }` rename
- `GET /firms/people` everyone across the client's firms
- `GET /firms/:id/team`, `POST /firms/:id/members`, `PATCH /firms/:id/members/:memberId`, `POST /firms/:id/invites`

Super Admin (`/api/admin`):
- `GET /clients`, `GET /clients/:id`, `PATCH /clients/:id { name?, maxFirms? }`
- `POST /orgs { …, clientId }` adds a firm to an existing client; without `clientId` it starts a new client whose primary firm it is

Code: `src/server/modules/firms/` (`core.ts` is shared by Super Admin and client creation), `src/server/modules/clients/`. Tests: `src/test/int/firms.int.test.ts`.

## Rules worth knowing

- A firm must keep at least one active Owner; you cannot change your own role or access from the team screen.
- People can be added to a firm only from the same client's other firms (use an invite for anyone new).
- Closing a firm is a Super Admin action (archive). Archiving the primary firm does not touch the other firms.
