# Billing module – end-to-end spec (v0.1)

Goal: record the paper bills (challans) given through the week, turn them into a clean bill with a few taps, track who owes what, and record payments – with every payment flowing into Expenses as a new **fund**.

## 1. Documents
| Document | What it is | Counts as a debit for the customer |
|---|---|---|
| **Challan** | The paper bill given with goods. Recorded exactly as written: **book no. + bill no.**, date, items. Status: *Open* (to be billed), *Billed*, *Paper only* | Yes, until it is billed (then the bill replaces it) |
| **Bill** | The formal bill made from one or more challans (or from scratch), from a template | Yes |
| **Opening balance** | Old dues before Easerp was used | Yes |
| **Payment** | Money received (cash/UPI/bank/cheque) | Credit |

No GST engine: tax is an **optional line** (e.g. GST 18%) the user can switch on per bill.

## 2. Customer ledger (same idea as the worker ledger)
- Customer balance = debits (active bills + unbilled challans + opening) − payments.
- **Paid / partly paid / overdue** per document is derived: payments are applied **oldest first**, or to a **specific bill** when chosen. Leftover = advance credit.
- Aging: not yet due · 1–15 · 16–30 · 30+ days overdue. Due date = bill date + customer's credit days (default 15).

## 3. Add challan (3 steps, built for speed)
1. **Customer** – search / recent, or add new.
2. **Challan** – book no. + bill no. (smart default: same book, next number; duplicate blocked), date, items. Item rows pick from a **catalog** and remember **the last rate for that customer**; qty × rate = amount; optional *paper only*, optional *money received now*, photo.
3. **Done** – add another for the same customer, or make the bill.

## 4. Make bill – editable preview
1. **Pick customer + challans** (default all unbilled; filter this week / this month).
2. **The preview is the form.** Click any field on the bill to edit it: bill no., date, due date, customer block, every item line (description, qty, unit, rate), add/remove lines, discount (₹ or %), extra charge (transport…), optional GST %, round-off, previous balance line, notes/terms, signature. Totals and *amount in words* update live.
- Controls above: template (Classic / Modern / Compact), accent colour, *merge same items* vs *list challan-wise*.
- Save → challans become *Billed*, bill number advances. Bills stay editable; **void with a reason** returns challans to *Open*.
- Bill page: print / save PDF, share on WhatsApp, record payment, edit, void.

## 5. Payments → Funds
Record payment: amount, mode, account, date, reference, **apply to** (oldest first / a specific bill) with a live preview of what gets cleared; optional contract tag. It creates a money-in **fund** (type *Customer payment*) in Expenses, so the money can be spent and traced.

## 6. Customers
Search/filter (dues, overdue, unbilled). Profile tabs: Overview (due, credit, aging, actions) · Documents (challans, bills) · Payments · Statement (ledger with running balance, print/share) · Details (contact, GSTIN, credit days, opening balance).

## 7. Settings & reports
Business details, terms, footer, signature, bill numbering (prefix + next), default credit days, default template/accent, default tax, **item catalog**. Report: sales, collected, outstanding, by customer, top items, aging.

## 8. Later
Quotations, credit notes/returns, recurring bills, e-invoice/GST returns, reminders by WhatsApp/SMS, customer-wise price lists.

## 9. GST tax invoice (v0.2 – replaces "no GST engine")
- **Bill type per bill:** *GST tax invoice* (default when the business has a GSTIN) or *Simple bill*.
- **Header:** TAX INVOICE, copy label (Original for Recipient / Duplicate for Transporter / Triplicate for Supplier – print one or all three), supplier block with GSTIN, state + code, PAN, phone, email; invoice no., date, due date, place of supply, reverse charge, PO no., vehicle no., e-way bill no.
- **Parties:** Bill-to (buyer) with GSTIN + state, Ship-to (same as buyer or different). GSTIN format is validated live and the **state and PAN are read from the GSTIN automatically**.
- **Lines:** description, HSN/SAC, qty, unit, rate, discount %, taxable value, GST %, tax, amount. HSN and GST % **fill in automatically from the item catalog**; every field stays editable.
- **Automatic tax:** supplier state = place of supply → **CGST + SGST** (half each); otherwise **IGST**. A banner on the bill says which rule applied. Extra charges (transport, loading) carry their own GST %.
- **Totals:** taxable value, CGST/SGST or IGST, round-off, grand total, amount and tax amount in words, **HSN-wise tax summary**.
- **Footer:** bank/UPI details, terms, declaration, "For <business> – Authorised signatory".
- **Safeguards:** a GST invoice cannot be saved with an invalid supplier GSTIN; an invalid buyer GSTIN must be fixed or cleared.
- **Reports:** GST charged by CGST / SGST / IGST for the period.
- Rates in the sample catalog are examples – confirm HSN codes and rates with the CA. Later: GSTR-1 export, e-invoice IRN/QR, e-way bill generation, credit notes.
