import type { useBillingSummary } from "@/features/billing/hooks";
import type { useMoneySummary } from "@/features/money/hooks";
import type { useDue } from "@/features/payroll/hooks";

export interface AttentionItem { label: string; value?: string; href: string; tone?: "warn" }

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** What needs the owner's eyes: untraced expenses, overdue dues, unbilled challans, workers waiting for pay. */
export function buildAttention(
  m: ReturnType<typeof useMoneySummary>["data"],
  billing: ReturnType<typeof useBillingSummary>["data"],
  due: ReturnType<typeof useDue>["data"],
): AttentionItem[] {
  const out: AttentionItem[] = [];
  if (m && m.untraced.count > 0) out.push({ label: `${plural(m.untraced.count, "expense")} not traced to a fund`, value: m.untraced.amount, href: "/money/txns", tone: "warn" });
  if (m && m.payables.overdue > 0) out.push({ label: `${plural(m.payables.overdue, "credit purchase")} overdue`, value: m.payables.outstanding, href: "/money/payables", tone: "warn" });
  if (billing && BigInt(billing.overdue) > 0n) out.push({ label: "Customers with overdue bills", value: billing.overdue, href: "/billing/customers", tone: "warn" });
  if (billing && billing.unbilledChallans.count > 0) out.push({ label: `${plural(billing.unbilledChallans.count, "challan")} not billed yet`, value: billing.unbilledChallans.total, href: "/billing/bills/new" });
  const waiting = due?.workers.filter((w) => BigInt(w.toPayNow) > 0n).length ?? 0;
  if (waiting > 0) out.push({ label: `${plural(waiting, "worker")} waiting to be paid`, value: due?.totalToPay, href: "/payroll" });
  return out;
}
