import { canOpen } from "@/shared/access";

type Module = "PAYROLL" | "BILLING" | "MONEY" | "REPORTS";
export interface QuickLink { label: string; hint: string; href: string; words: string; module?: Module; /** Runs instead of navigating. */ action?: "entry" }

/**
 * Every screen and common action, shipped with the app. Matching runs right in the browser, so basic things are found
 * the instant a letter is typed, with no server call. A new screen only needs one line here.
 */
export const QUICK_LINKS: QuickLink[] = [
  { label: "Dashboard", hint: "Cash, dues and charts", href: "/dashboard", words: "home overview summary graph chart" },
  { label: "New entry: money in or out", hint: "Record cash, expense, advance", href: "/money", words: "add expense income receive spend entry", module: "MONEY", action: "entry" },
  { label: "Finances", hint: "Money overview", href: "/money", words: "money cash bank", module: "MONEY" },
  { label: "Transactions", hint: "Every money entry", href: "/money/txns", words: "entries history ledger", module: "MONEY" },
  { label: "Funds", hint: "Where money came from", href: "/money/funds", words: "fund advance trace source", module: "MONEY" },
  { label: "Projects", hint: "Jobs and projects", href: "/money/contracts", words: "project job work contract", module: "MONEY" },
  { label: "To pay", hint: "Bought on credit", href: "/money/payables", words: "payable credit purchase supplier dues", module: "MONEY" },
  { label: "Move cash", hint: "Cash to bank and back", href: "/money/move", words: "transfer bank deposit withdraw", module: "MONEY" },
  { label: "Money report", hint: "In, out and balances", href: "/money/report", words: "report statement", module: "MONEY" },
  { label: "Payroll", hint: "Workers and wages", href: "/payroll", words: "salary wages", module: "PAYROLL" },
  { label: "Workers", hint: "All workers", href: "/payroll/workers", words: "staff labour employee", module: "PAYROLL" },
  { label: "Add worker", hint: "New worker", href: "/payroll/workers/new", words: "new staff labour employee create", module: "PAYROLL" },
  { label: "Mark attendance", hint: "Present, half, absent", href: "/payroll/mark", words: "present absent today", module: "PAYROLL" },
  { label: "Attendance sheet", hint: "Month view", href: "/payroll/sheet", words: "month calendar", module: "PAYROLL" },
  { label: "Sites", hint: "Work sites", href: "/payroll/sites", words: "location project", module: "PAYROLL" },
  { label: "Payroll summary", hint: "Wages report", href: "/payroll/summary", words: "report wages", module: "PAYROLL" },
  { label: "Billing", hint: "Bills, challans, customers", href: "/billing", words: "invoice sales", module: "BILLING" },
  { label: "New bill", hint: "Make a GST or simple bill", href: "/billing/bills/new", words: "invoice create add gst sale", module: "BILLING" },
  { label: "Bills", hint: "All bills", href: "/billing/bills", words: "invoices sales", module: "BILLING" },
  { label: "New challan", hint: "Record a delivery", href: "/billing/challans/new", words: "delivery add create", module: "BILLING" },
  { label: "Challans", hint: "All challans", href: "/billing/challans", words: "delivery", module: "BILLING" },
  { label: "Customers", hint: "All customers", href: "/billing/customers", words: "client party buyer", module: "BILLING" },
  { label: "Add customer", hint: "New customer", href: "/billing/customers/new", words: "new client party buyer create", module: "BILLING" },
  { label: "Customer payments", hint: "Payments received", href: "/billing/payments", words: "received receipts", module: "BILLING" },
  { label: "Billing report", hint: "Sales and dues", href: "/billing/report", words: "report sales gst", module: "BILLING" },
  { label: "Settings", hint: "Business, team, items", href: "/settings", words: "preferences configure" },
  { label: "Business details", hint: "Name, GSTIN, address, bank", href: "/settings/business", words: "company gstin gst address logo signature profile phone email bank upi pan" },
  { label: "Bills & template", hint: "Look, logo, signature, UPI QR", href: "/settings/billing", words: "invoice bill template classic modern compact colour accent numbering prefix terms declaration footer credit days logo signature sign stamp upi qr pay scan sample preview" },
  { label: "Signature", hint: "Printed on every bill", href: "/settings/billing", words: "sign authorised signatory stamp bill template" },
  { label: "Company logo", hint: "Printed on every bill", href: "/settings/billing", words: "brand image picture bill template" },
  { label: "UPI QR on bills", hint: "Scan to pay from the bill", href: "/settings/billing", words: "upi qr code pay payment scan gpay phonepe paytm bill" },
  { label: "Items & GST rates", hint: "Products and services", href: "/settings/items", words: "catalog product hsn gst rate" },
  { label: "Sites (settings)", hint: "Manage sites", href: "/settings/sites", words: "location project" },
  { label: "Payroll rules", hint: "Pay cycle, overtime", href: "/settings/payroll", words: "wages cycle" },
  { label: "Accounts", hint: "Cash and bank accounts", href: "/settings/accounts", words: "bank cash upi" },
  { label: "Categories", hint: "Expense categories", href: "/settings/categories", words: "expense type" },
  { label: "Link types", hint: "How entries connect", href: "/settings/link-types", words: "trace link" },
  { label: "Firms", hint: "Your businesses", href: "/settings/firms", words: "business company switch add" },
  { label: "Team", hint: "People and invites", href: "/settings/team", words: "users staff invite members access role password" },
  { label: "Roles", hint: "What each role can do", href: "/settings/roles", words: "permissions access" },
  { label: "My account", hint: "Password, sign out", href: "/settings/account", words: "profile password logout sign out view desktop" },
];

/** Only what this person may open, then those whose label or keywords start with / contain every typed word. */
export function matchQuickLinks(text: string, can: (p: string) => boolean, hasModule: (m: Module) => boolean, limit = 6): QuickLink[] {
  const words = text.toLowerCase().split(/\s+/).filter(Boolean);
  const allowed = QUICK_LINKS.filter((l) => (!l.module || hasModule(l.module)) && canOpen(l.href, can));
  if (!words.length) return allowed.slice(0, limit);
  const scored = allowed.flatMap((l) => {
    const label = l.label.toLowerCase();
    const hay = `${label} ${l.words}`;
    if (!words.every((w) => hay.includes(w))) return [];
    const score = words.reduce((s, w) => s + (label.startsWith(w) ? 3 : label.includes(w) ? 2 : 1), 0);
    return [{ l, score }];
  });
  return scored.sort((a, b) => b.score - a.score).slice(0, limit).map((x) => x.l);
}
