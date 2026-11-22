# Status: what is built, what is open

Last updated after the desktop app, uploads, Super Admin two-step sign-in, integration tests and the UI gap pass.

## Built

- **Clients:** mobile app (`/m`), desktop app (`/d`), Super Admin (`/admin`), all on one API (`/api/v1`, `/api/admin`).
- **Payroll:** worker ledger, pay cycles, rates with history, attendance (day, month sheet, per-worker calendar), advances, bonuses (optionally paid now), corrections, cash returned, payouts with pay slips, summary.
- **Billing:** customers, challans (book/bill number, photo), GST or simple bills (editable, live totals, ship-to, reverse charge), payments allocated to bills, ageing, reports, bill PDF with three templates, logo and signature, copies (original/duplicate/triplicate).
- **Money:** every money-in is a fund, expenses draw from funds, links, contracts, payables, transfers, reports, transaction edit and void.
- **Platform:** organizations with plans and modules, invites, roles and permissions, team, audit log, read-only "view as org", archive/restore, platform staff, TOTP two-step sign-in with backup codes.
- **Sharing:** one Share menu everywhere (WhatsApp, Email, Copy link, device share). Bills share a signed public link with a no-login page and PDF download. Ship-to prints on the bill, preview and PDF.
- **Safety:** tenant-scoped database client, permission checks, login rate limits, idempotency keys on money writes, change password, health check, security headers, error pages.
- **Tests:** 130 unit tests (`pnpm test`) and 74 integration tests against a separate `*_test` database (`pnpm test:int`).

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
- **Data:** the development database contains test data from building and testing; the seed only creates the platform admin and two plans.
