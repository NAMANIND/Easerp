import type { BillRow } from "../types";
import { Badge } from "@/ui/mobile/list";

/** The status badge for one bill: Deleted, Paid, Overdue, Part paid or Unpaid. */
export function BillBadge({ bill }: { bill: Pick<BillRow, "status" | "payment"> }) {
  if (bill.status === "VOID") return <Badge tone="danger">Deleted</Badge>;
  const p = bill.payment;
  if (!p) return null;
  if (p.status === "paid") return <Badge tone="success">Paid</Badge>;
  if (p.daysOverdue > 0) return <Badge tone="danger">Overdue</Badge>;
  return p.status === "partial" ? <Badge tone="warning">Part paid</Badge> : <Badge>Unpaid</Badge>;
}
