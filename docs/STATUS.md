# Status: what is built, what is open

Last updated after the dashboard charts, firms, sharing and the bill-created flow.

## Built

- **Clients:** mobile app (`/m`), desktop app (`/d`), Super Admin (`/admin`), all on one API (`/api/v1`, `/api/admin`).
- **Payroll:** worker ledger, pay cycles, rates with history, attendance (day, month sheet, per-worker calendar), advances, bonuses (optionally paid now), corrections, cash returned, payouts with pay slips, summary.
- **Billing:** customers, challans (book/bill number, photo), GST or simple bills (editable, live totals, ship-to, reverse charge), payments allocated to bills, ageing, reports, bill PDF with three templates, logo and signature, copies (original/duplicate/triplicate).
- **Money:** every money-in is a fund, expenses draw from funds, links, contracts, payables, transfers, reports, transaction edit and void.
- **Firms:** a client can run up to 3 separate firms (the first is Primary); the primary firm's Owner adds firms and manages every firm's team, Super Admin can do all of it. See `docs/FIRMS.md`.
- **Permissions in the UI:** sidebar, tab bar, home tiles, pages and action buttons only show what the signed-in role can use (one rule table in `src/shared/access.ts`; the server still enforces everything).
- **Funds belong to accounts:** a fund can only pay for entries made from the account that holds it (server-enforced). In the New entry form, Choose mode needs no account (the picked funds decide it); Auto/General lets you pay from one or several accounts. A payment from several accounts is saved as one entry per account sharing a `groupId`, shown and voided together. Warns when an account would go below zero.
- **Platform:** organizations with plans and modules, invites, roles and permissions, team, audit log, read-only "view as org", archive/restore, platform staff, TOTP two-step sign-in with backup codes.
- **Sharing:** one Share menu everywhere (WhatsApp, Email, Copy link, device share). Bills share a signed public link with a no-login page and PDF download. Ship-to prints on the bill, preview and PDF.
- **Safety:** tenant-scoped database client, permission checks, login rate limits, idempotency keys on money writes, change password, health check, security headers, error pages.
- **Dashboard:** desktop dashboard with trend cards, area/bar/donut charts and 7D/30D/90D/12M periods (`/api/v1/reports/dashboard`). After a bill is created you land on the bill page with a "ready, share it" banner.
- **App icon:** favicon, home-screen icon and web manifest.
- **Tests:** 149 unit tests (`pnpm test`) and 92 integration tests against a separate `*_test` database (`pnpm test:int`). A production build (`pnpm build`) passes.

## Postponed on purpose

Login upgrades (phone/email codes, forgot-password), cloud file storage, deploy setup and browser end-to-end tests.

## Open / known limitations

- **Sending:** WhatsApp and email are share links (a message that opens WhatsApp or the mail app), not automatic sending; email cannot go to a customer address because customers have no email field. No GST return export or e-invoice.
- **Login:** no phone/email one-time codes and no forgot-password by email (needs an email provider). Client users have no two-step sign-in. If a platform admin loses both phone and backup codes, it needs a database edit.
- **Files:** stored on local disk (`UPLOAD_DIR`, default `.uploads/`); an S3 provider is not implemented and orphaned files are not cleaned up. Logos and signatures must be JPG or PNG.
- **Isolation:** enforced by the organization-scoped client, not by Postgres row-level security. The rate limiter is in memory (per server instance, resets on restart).
- **Deploy:** no Dockerfile, CI workflow or backup/restore docs yet. No job queue (PDFs render in-process).
- **Sharing:** a bill link is a signed 30-day link and cannot be revoked early (voiding the bill disables it).
- **UI:** Mobile has no challan details screen or `/billing/challans` and `/billing/payments` lists. A few lists on desktop show a capped number of rows ("Load more" where paging exists). Print output depends on the browser. No end-to-end browser tests yet.
- **Demo data:** no script yet to fill a business with a few months of realistic activity, so the dashboard charts look sparse on the dev database.
- **Data:** the development database contains test data from building and testing; the seed only creates the platform admin and two plans.
