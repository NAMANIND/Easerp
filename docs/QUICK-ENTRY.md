# Quick entry and the two Home screens (v0.2)

Feedback: most customers only need "money came in" and "money went out". The modules stay, but entering money must take a few taps from anywhere. Mobile is for **entering**. Desktop is for **viewing**.

## Mobile Home (input first)
- Greeting, then the three modules (Payroll, Billing, Expenses). **No numbers, no transaction list.**
- A **floating "New entry" button, bottom centre**, on every screen except the multi-step flows that have their own bottom button.
- "See summary" is a small link to a separate Summary page for when someone does want to look at numbers on the phone.
- **Simple mode** (switch on Home) hides Payroll and Billing and leaves only New entry, Transactions and Reports.

## Desktop Home (viewing first)
- Modules across the top, then the **dashboard**: cash and bank, to receive, workers to pay, latest transactions, today, and "needs attention".
- The same **New entry** button floats bottom right and opens the form as a centred dialog.

## The New entry form (one sheet, two tabs)
**Money out · Money in**. Amount first, then one tap on a chip. Save is always visible. "Save and add another" keeps it open. 7-second Undo after saving (voided, not deleted).

| Tab | What it can do end to end |
|---|---|
| **Money out** | Any expense with category, paid to, date, account, fund (oldest fund chosen automatically, splits across funds, tap to change), site, note, pay later |
| | **Worker pay:** pick the worker (due amount shown), Give advance or Pay wages. Wages are prefilled with what is due and cannot exceed what is owed |
| | **Pays a credit purchase:** typing a supplier with an open credit purchase offers to settle it |
| **Money in** | Customer payment, Project advance, Loan, Owner's money, Refund, Other. Always becomes a **fund**, named "Instalment 3" when a contract already has funds |
| | **Known customer:** also reduces their dues, with "Apply to: oldest first or a specific bill" |

Smart defaults: categories ordered by what the business uses; a known shop fills in its usual category; the last tab and account are remembered.

Not in the form (stays in the modules): moving cash between bank and cash (Expenses), attendance, challans and GST bills (links at the bottom of the sheet), statements, reports, editing and linking old entries.
