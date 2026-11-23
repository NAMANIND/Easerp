import { FileText, LayoutDashboard, Settings, Users, type LucideIcon } from "lucide-react";
import { FinancesIcon } from "@/ui/finances-icon";

export interface NavChild { href: string; label: string }
export interface NavItem { href: string; label: string; icon: LucideIcon; module?: "PAYROLL" | "BILLING" | "MONEY" | "REPORTS"; children?: NavChild[] }

/** The desktop client's whole route map. URLs are the same as on mobile (the proxy picks the page set). */
export const NAV: NavItem[] = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/money", label: "Finances", icon: FinancesIcon, module: "MONEY", children: [
    { href: "/money", label: "Overview" }, { href: "/money/txns", label: "Transactions" }, { href: "/money/funds", label: "Funds" },
    { href: "/money/contracts", label: "Contracts" }, { href: "/money/payables", label: "To pay" }, { href: "/money/move", label: "Move cash" }, { href: "/money/report", label: "Report" },
  ] },
  { href: "/payroll", label: "Payroll", icon: Users, module: "PAYROLL", children: [
    { href: "/payroll", label: "Overview" }, { href: "/payroll/workers", label: "Workers" },
    { href: "/payroll/attendance", label: "Attendance" }, { href: "/payroll/sites", label: "Sites" }, { href: "/payroll/summary", label: "Summary" },
  ] },
  { href: "/billing", label: "Billing", icon: FileText, module: "BILLING", children: [
    { href: "/billing", label: "Overview" }, { href: "/billing/customers", label: "Customers" }, { href: "/billing/challans", label: "Challans" },
    { href: "/billing/bills", label: "Bills" }, { href: "/billing/payments", label: "Payments" }, { href: "/billing/report", label: "Report" },
  ] },
  { href: "/settings", label: "Settings", icon: Settings, children: [
    { href: "/settings", label: "Overview" }, { href: "/settings/business", label: "Business" }, { href: "/settings/billing", label: "Bills & template" },
    { href: "/settings/items", label: "Items & GST" }, { href: "/settings/sites", label: "Sites" }, { href: "/settings/payroll", label: "Payroll rules" },
    { href: "/settings/accounts", label: "Accounts" }, { href: "/settings/categories", label: "Categories" }, { href: "/settings/link-types", label: "Link types" },
    { href: "/settings/firms", label: "Firms" }, { href: "/settings/team", label: "Team" }, { href: "/settings/roles", label: "Roles" },
  ] },
];
