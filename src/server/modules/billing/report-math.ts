/** Grouping helpers for the billing report. Pure, so they are easy to test. */
export interface SaleRow { customerId: string; name: string; total: bigint }
export interface ItemRow { description: string; qty: string; amount: bigint }

/** Sales per customer, biggest first. */
export function salesByCustomer(rows: SaleRow[], limit = 10) {
  const m = new Map<string, { customerId: string; name: string; total: bigint; bills: number }>();
  for (const r of rows) {
    const cur = m.get(r.customerId) ?? { customerId: r.customerId, name: r.name, total: 0n, bills: 0 };
    cur.total += r.total;
    cur.bills += 1;
    m.set(r.customerId, cur);
  }
  return [...m.values()].sort((a, b) => (b.total > a.total ? 1 : b.total < a.total ? -1 : 0)).slice(0, limit);
}

/** Best-selling items by amount (case-insensitive names). */
export function topItems(rows: ItemRow[], limit = 10) {
  const m = new Map<string, { name: string; qty: number; amount: bigint }>();
  for (const r of rows) {
    const k = r.description.trim().toLowerCase();
    const cur = m.get(k) ?? { name: r.description.trim(), qty: 0, amount: 0n };
    cur.qty += Number(r.qty);
    cur.amount += r.amount;
    m.set(k, cur);
  }
  return [...m.values()].sort((a, b) => (b.amount > a.amount ? 1 : b.amount < a.amount ? -1 : 0)).slice(0, limit);
}
