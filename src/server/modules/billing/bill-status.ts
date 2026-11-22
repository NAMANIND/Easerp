/** Which payment-status filter a bill's ledger document matches. Pure so it is easy to test. */
export type PaymentFilter = "unpaid" | "partial" | "paid" | "overdue";

export interface DocLike { status: "paid" | "partial" | "unpaid"; outstanding: bigint; daysOverdue: number }

export function matchesPaymentFilter(doc: DocLike | null | undefined, filter: PaymentFilter): boolean {
  if (!doc) return false;
  if (filter === "overdue") return doc.outstanding > 0n && doc.daysOverdue > 0;
  return doc.status === filter;
}
