/**
 * Pay slip maths, pure and unit tested. A slip lists everything on the worker's ledger since the PREVIOUS payout,
 * the balance before paying, the amount paid and the balance after.
 */
export interface SlipRow {
  id: string;
  type: "EARNING" | "BONUS" | "CASH_RETURNED" | "CORRECTION" | "ADVANCE" | "PAYOUT";
  amount: bigint;
  date: Date;
  /** When the entry was saved. */
  createdAt?: Date;
  note: string | null;
  bonusKind: string | null;
  voidedAt: Date | null;
  payoutId: string | null;
}

export interface Slip {
  voided: boolean;
  /** Balance right after the previous payout (0 if there was none). */
  openingBalance: bigint;
  lines: (SlipRow & { balanceAfter: bigint })[];
  balanceBefore: bigint;
  amountPaid: bigint;
  balanceAfter: bigint;
}

/** `rows` must be the worker's whole ledger in chronological order. Returns null when the payout is not in it. */
export function buildSlip(rows: SlipRow[], payoutId: string): Slip | null {
  const idx = rows.findIndex((r) => r.type === "PAYOUT" && r.payoutId === payoutId);
  if (idx < 0) return null;
  const entry = rows[idx]!;

  // The previous non-voided payout before this one marks where this slip starts.
  let prev = -1;
  for (let i = idx - 1; i >= 0; i--) {
    if (rows[i]!.type === "PAYOUT" && !rows[i]!.voidedAt) { prev = i; break; }
  }
  let running = 0n;
  for (let i = 0; i <= prev; i++) if (!rows[i]!.voidedAt) running += rows[i]!.amount;
  const openingBalance = running;

  const lines: Slip["lines"] = [];
  for (let i = prev + 1; i < idx; i++) {
    const r = rows[i]!;
    if (r.voidedAt) continue;
    running += r.amount;
    lines.push({ ...r, balanceAfter: running });
  }
  const amountPaid = -entry.amount;
  return { voided: !!entry.voidedAt, openingBalance, lines, balanceBefore: running, amountPaid, balanceAfter: running - amountPaid };
}
