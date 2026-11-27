# Easerp demo guide

How to show Easerp from nothing to a working business, with the exact taps for each step. Every flow marked ✅ was
walked through in a real browser on a clean database (mobile layout, desktop for the dashboard and search) and the
numbers were checked by hand. Flows marked ⚠️ were not clicked through; see "Not verified" at the end.

**Demo order (about 12 minutes):** Super Admin → Items → Customer → Bill → Payment → Site and worker → Attendance →
Money in (fund) → Money out → Worker pay → Search → Desktop. The sample figures below add up, so you can say the
totals out loud.

## Where things are (mobile)

| I want to… | Go to |
| --- | --- |
| Add a product or service I sell (HSN, GST, rate) | Home → ⚙ Settings → **Items & GST rates** → **+** |
| Add a customer | Billing → Customers → **+** (or the customer picker while billing → **+ New customer**) |
| Make a bill | Billing → **+** → *New bill* (or *From challans*) |
| Record a customer payment | Open the bill → **Record payment for this bill**, or the customer page → **Payment** |
| Add a site | Settings → **Sites** → **+** |
| Add a worker | Payroll → Workers → **+** |
| Mark attendance | Payroll → **Mark attendance** → pick the site |
| Pay a worker, give an advance, bonus | Open the worker → **Pay out / Advance / Bonus** |
| Money in or out | The big green **+** (New entry) in the bottom bar |
| See where money came from | Finances → **Funds** → open a fund |
| Find anything | Home → 🔍 (desktop: ⌘K or the search box at the top) |
| Switch to desktop layout | Settings → You → **Use desktop view** |
| Add team members, change roles | Settings → **Team** and **Roles** (Owner only) |

Items you add in Settings appear as **Quick add from your items** chips on the bill form. Tapping a chip fills the name,
unit, rate, HSN and GST for you.

## Sample business used in this guide

Sharma Traders Pvt Ltd (GSTIN 27AAPFU0939F1ZV, Pune), owner Rakesh Sharma. One item (Cement bag 50kg, ₹420, HSN 2523,
GST 28%), one customer (Gupta Constructions, ₹5,000 old dues), one site (Baner Tower Site), one worker (Ramesh Yadav,
₹700 a day).

## Flows

### 1. Super Admin creates a business ✅
1. Open `/admin/login`, sign in as platform staff.
2. **Organizations → New organization.** Pick *New client*, fill business name, plan (Growth gives all modules),
   optional GSTIN/address, and the first owner's name and email or phone.
3. **Create organization.** It shows a one-time **invite link**. Copy it now; it cannot be shown again.
4. Roles, categories, a Cash account and bill numbering are created automatically.

### 2. Owner accepts the invite ✅
Open the link, enter name and a password, **Create account**. The owner lands on Home.

### 3. Add items ✅
Settings → Items & GST rates → **+**. Name and rate are enough; Unit is optional (blank shows as "pcs"). Pick the GST %
and HSN. Saved items appear as chips when billing.

### 4. Add a customer ✅
Billing → Customers → **+**: name, optional phone, optional "old dues before Easerp". No GSTIN field on purpose.

### 5. Make a bill ✅
1. Billing → **+** → **New bill** → pick the customer (search, or **+ New customer**).
2. Choose **GST invoice** or **Simple bill**.
3. Tap the item chip under *Quick add from your items*, set the quantity (100). Use **Add item** for more lines.
4. **Preview bill** shows the real bill: subtotal ₹42,000, CGST ₹5,880, SGST ₹5,880, **total ₹53,760**.
5. **Create bill** → INV-0001 opens. Download PDF, Print and Share are right there; change template and colour below.

### 6. Record a payment ✅
On the bill → **Record payment for this bill** → amount 20,000, mode (Cash/UPI/Bank/Cheque), account, then
*Oldest first* or *A specific bill* → **Save payment**. Status turns **partial**. The customer page now shows
₹38,760 to receive (53,760 − 20,000 + 5,000 old dues). The payment also becomes a ₹20,000 money-in fund.

### 7. Site and worker ✅
Settings → Sites → **+** → name → **Add site**. Payroll → Workers → **+**: name, phone, *Works at* (search or add a
site), Daily/Weekly/Monthly, rate per day (700) → **Save worker**.

### 8. Attendance ✅
Payroll → Mark attendance → site → **Present / Half / Absent** (or *Mark all present*, *Same as yesterday*) →
**Save attendance**. Shows "Day's wages ₹700".

### 9. Money in: a fund ✅
Green **+** → **Money in** → amount 1,00,000 → type *Project advance* → From whom → Fund name "Tower advance" →
*Contract / project*: type a name and tap **Create "Baner Tower"** → **Save as fund**. Cash in hand is now ₹1,20,000
(this fund plus the ₹20,000 customer payment).

### 10. Money out, traced to funds ✅
Green **+** → **Money out** → **Expense** → amount 30,000 → category (type "Cement", tap **Create "Cement"**) →
*Paid from* **Auto**. The green tick and "Traced to the oldest funds in this account" confirm which fund it used.
Result: the ₹20,000 customer fund is used up and ₹10,000 comes from Tower advance, leaving ₹90,000 (Funds → open it).
*Choose* picks funds yourself, *General* uses none, *Pay later* records a credit purchase (Finances → To pay).

### 11. Worker advance and pay out ✅
Open the worker → **Advance** → 200 → **Give advance**. Then **Pay out** → *Pay what's due* shows ₹500 (700 − 200)
and the fund it comes from → **Pay now**. A pay slip (PS-0001) opens with date and time and can be printed or shared.

### 12. Search ✅
Home → 🔍, type 2 or more letters of a name, phone, bill number, or an amount. Results are grouped (Customers, Bills,
Funds, Transactions…) and show only what the person's role may open. Desktop: click the top search box.

### 13. Desktop view ✅
Settings → You → **Use desktop view**. Dashboard shows cash ₹89,300, to receive ₹38,760, funds left ₹89,300; the
sidebar has Finances, Payroll, Billing, Settings; **New entry** is top right. Use **Mobile view** (bottom left) to
switch back.

## Quick reference: what each role sees

| Role | Can do |
| --- | --- |
| Owner | Everything, including Team, Roles, Settings |
| Accountant | Everything except Settings and Team |
| Supervisor | Attendance, advances, expenses; sees workers and money |
| Billing clerk | Customers, challans, bills, payments; sees money |
| Viewer | Read-only everywhere |

To show it: Settings → Team → invite someone with a role, open the link in a private window and sign in. Menus,
buttons and search results shrink to what that role may do, and the server refuses anything else.

## Talking points
- **Funds belong to accounts.** Every rupee in becomes a fund; every expense can be traced back to it.
- **No copies to explain.** A GST bill is always "Original"; Share sends the PDF itself.
- **Date and time are saved everywhere** (bills, payments, entries, slips).
- **One search** finds customers, bills, workers, funds, contracts and entries.
- **Mobile first, desktop for the office.** Same data, same login.

## Not verified in this pass ⚠️
- Challan flow, editing or voiding a bill, bill from challans.
- Team invite and role switching, Firms (more than one business under a client), Roles editor.
- Money report, Summary, Payroll summary, attendance sheet, CSV exports, Move cash ⇄ bank, multi-account split payment.
- Share and PDF on a real phone (the browser can't test the phone's share sheet).
- Login extras (OTP, forgot password) are not built yet.

## Small things to know before presenting
- The Enter key does not submit the small "Add" sheets; tap the button.
- First open of a screen on a slow connection shows grey placeholders for a moment.
- Run the demo on a fresh business so you do not show test data. Create one from Super Admin (flow 1).
