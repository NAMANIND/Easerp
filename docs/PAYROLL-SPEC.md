# Payroll module – end-to-end spec (v0.1)

Scope: everything behind the two Payroll buttons (**Mark attendance**, **Search worker**) plus the pages they reach. Billing and Expenses come later.

## 1. Core model: one running ledger per worker

Instead of marking days "paid/unpaid" (which breaks on part payments, advances, back-dated edits), each worker has a **ledger**:

| Entry | Effect on balance | Source |
|---|---|---|
| Day earning (rate × days + overtime) | **+** | derived from attendance |
| Bonus | **+** | manual (Festival / Performance / Attendance / Other) |
| Cash returned by worker | **+** | manual |
| Correction | **±** | manual, with reason |
| Advance (money given today) | **−** | manual |
| Payout (cash/UPI/bank handed over) | **−** | manual |

`balance = Σ entries`. Positive = we owe the worker. Negative = worker owes us (advance not yet worked off).
- **Advance recovery is automatic**: it simply reduces the balance. No separate "recover" step.
- **Part payments** work: pay any amount; the rest stays in the balance.
- **Editing a past day** changes the balance automatically (warn the user if the day is before the last payout).
- **Void, don't delete**: a wrong payout/advance/bonus is voided with a reason and stays visible.
- Each payout/advance/paid-bonus will later create a money-out entry in the Expenses module.

## 2. Pay cycles (weekly / monthly / daily)

- Cycle belongs to the **site assignment** (a person can be weekly at one site and daily at another).
- Org setting: **which weekday the week ends** (default Saturday).
- A day's earning becomes **due** when its period ends: daily = that day, weekly = the week-end day, monthly = last day of month.
- **To pay now** = balance − earnings not yet due. Advances/bonuses/corrections count immediately.
- Payout options: **pay what's due**, **pay full balance** (including upcoming days), or **custom amount**.

## 3. Rates

- Rate is per worker **per site** (assignment), per day. History is kept with an **effective-from date**.
- Attendance stores the rate used that day, so rate changes never alter past days.
- Overtime: optional hours per day, paid at `rate ÷ hours-per-day × multiplier` (org settings, default 8h × 1.0).

## 4. Mark attendance (site-wise, 3 steps)

1. **Choose site + date** – prev/next day, today's overview (present / half / absent, wages), pending sites, link to monthly attendance sheet.
2. **Mark workers** – Present / Half / Absent per person. Shortcuts: *Mark all present*, *Same as yesterday*, *Site closed today*. Per row "⋯": overtime hours, note, **give advance right here**. *+ Worker not listed* adds someone from another site for the day (or permanently). Warning if the same person is already marked at another site that date (can be a half day at each; warns if total > 1 day).
3. **Done** – counts, day's wages, which sites are still pending, share summary.
- Save needs everyone marked, or **Save, finish later** (unmarked stay "pending", not absent).
- Back-dated marking allowed; future dates warned.
- **Attendance sheet** (muster): month grid per site, tap a cell to edit that day.

## 5. Search worker

- Search by name/phone. Filters: All · To pay · Owes advance · Weekly · Daily · Monthly · by site · Left.
- Top summary: total to pay now, advances out; **Payments due** list (pay each worker in one tap).
- **Worker profile** tabs:
  - **Overview** – To pay now, advances since last payout, upcoming (not yet due); actions: Pay out, Mark attendance (any day), Give advance, Add bonus, Correction; sites & rates; recent activity.
  - **Attendance** – month calendar; tap a day to mark/edit (choose site, status, overtime, note).
  - **Statement** – full ledger with running balance, filters, void, print/share.
  - **Details** – phone, address, joining date, preferred pay mode, notes; sites/rates/cycles (change rate from a date, add/remove site); mark as **Left** (warns if balance ≠ 0) / reactivate.
- **Payout** – breakdown, suggested amount, mode (cash/UPI/bank), date, note → **pay slip** (print/share).

## 6. Reports & settings

- **Payroll summary** by period (this/last week, this/last month): per worker days, earned, bonus, advances, paid, balance; plus cost per site.
- **Settings**: week-end day, overtime hours/day and multiplier, default pay mode.

## 7. Permissions (when roles are built)

- Site supervisor: mark attendance, give advance. No payouts, rates or voiding.
- Accountant/Owner: everything. Voids and past-day edits are audit-logged (who, when, before/after).

## 8. Later (not in this prototype)

Auto attendance bonus rules; advance installment plans; bulk payout for all due workers; photo/biometric attendance; Hindi labels.
