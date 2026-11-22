# Expenses & money module – end-to-end spec (v0.1)

Goal: know where every rupee came from and where it went, and answer "this ₹190K from X – how exactly was it spent?"

## 1. What moves money
| Kind | Example | Effect |
|---|---|---|
| **Money in** | Advance from a client, customer payment (later from Billing), loan, owner's money, refund | + on an account |
| **Money out** | Cement, diesel, rent, tempo, tools… and **payroll payouts/advances (automatic)** | − on an account |
| **Transfer** | Withdraw cash from bank, deposit cash in bank | moves between accounts, not income/expense |
| **Pay later (payable)** | Cement bought on credit | no money moves until paid; shows in "To pay" |

Accounts: Cash in hand, Bank (more can be added). Balance = opening + in − out ± transfers.

## 1b. Funds (v0.2 – replaces the earlier "wallet" wording)
- **Every payment received is its own Fund** – a separate chunk, even from the same person. Gupta paying 3 times = 3 funds, each tracked on its own.
- A fund has an optional **name** (e.g. "Instalment 2"; auto-named when a contract already has funds) and an optional **Contract / Project** tag.
- Funds are **not tied to an account**: the account says where money physically sits (cash/bank). Withdrawing cash from the bank is a *transfer*, not new money; funds are unaffected.
- Expenses (and payroll payouts, advances, credit payments) pick one or more funds; a fund finishes when empty and moves to "Finished funds".
- **Contract page**: all funds of a contract added up (received / spent / left), spent-by-category, every expense taken from it.

## 2. Add expense (3 steps, resolved at entry time)
(Steps now: 1 amount + what for · 2 account + fund(s) · 3 details.)
1. **How much + what for** – big amount, category tiles (Materials, Fuel, Transport, Rent, Tools & repairs, Food & tea, Electricity, Other + custom).
2. **Details** – paid to (suggestions from past), site (optional), account (cash/bank), date (today/yesterday/other), note, bill photo, **Paid now / Pay later**.
3. **Which money paid for this?** – list of money-in with balance left, oldest pre-filled, split allowed, can be left empty ("general funds"). Skipped for Pay later.
Done screen shows the link ("₹50,000 from Gupta Associates · ₹70,000 left").

## 3. Money received (2 steps)
Amount + from whom + type (Project advance, Customer payment, Loan, Owner's money, Refund, Other) → account, date, site, reference (cheque/UTR), note. Refund type can point at the expense it refunds. Done screen offers **"Spend from this money"**.

## 4. Fund trace = transaction links
- `transaction_links(parent, child, link_type, amount?, void)`; link types are an org-managed list ("Paid from", "Refund of", …) each with *tracks amount* yes/no.
- Many-to-many, optional, chainable. Created at entry time, **or any time later** from a transaction's page (link an old expense to a money-in, or link a refund to an expense).
- Money-in page = statement: received, spent, left, bar, list of expenses taken from it, warning for untraced expenses, print/share.
- Expense page = "Paid from" list, link/unlink.
- Rules: an inflow can't be spent beyond its amount; an expense can't be covered beyond its amount; voiding a transaction ignores its links (links are voided, never deleted).
- Payroll payouts/advances appear automatically as money-out ("From Payroll") and can be linked like any expense.

## 5. Payables (credit purchases)
Pay later creates a payable (party, amount, category, site, bill). **Pay** records a payment (full/part) as a normal expense with account and "paid from" – the payable shows paid/remaining and age.

## 6. Transactions list
Filters: All / In / Out / Transfers, period, search (party/note), category, site, account; special views: *Not traced*, *Money-in with balance left*. Each row shows a chip: Traced / Partly / Not traced (out), "₹x left" / Fully spent (in). Voided rows struck through.

## 7. Reports
Period: money in/out/net; out by category, by site, top parties; every money-in with spent/left; payables outstanding; untraced total.

## 8. Controls
No deletes – **void with a reason**; edits of non-linked details allowed (amount only if no links); audit log later. Roles later: supervisor can add small expenses, accountant/owner see everything.

## 9. Not in this prototype
Recurring expenses (rent), budgets per site, bank statement import, multi-currency, GST input credit.
