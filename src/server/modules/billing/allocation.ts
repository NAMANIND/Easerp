/** Pure payment-allocation logic (no database). BUILD-SPEC §13.2. */

export type DocRef = { kind: "opening" } | { kind: "challan"; id: string } | { kind: "bill"; id: string };

export interface OpenDoc {
  ref: DocRef;
  /** Stable key: "opening" | "challan:<id>" | "bill:<id>". */
  key: string;
  date: Date;
  /** Tiebreak for documents on the same date (creation order). */
  seq: number;
  outstanding: bigint;
}

export const docKey = (ref: DocRef) => (ref.kind === "opening" ? "opening" : `${ref.kind}:${ref.id}`);

const byAge = (a: OpenDoc, b: OpenDoc) => +a.date - +b.date || a.seq - b.seq;

export type ApplyMode = { mode: "oldest" } | { mode: "bill"; billId: string } | { mode: "challan"; challanId: string };

/**
 * Split a payment across open documents.
 * - oldest: oldest document first.
 * - bill / challan: the chosen document first, the rest oldest-first.
 * Anything left over is advance credit.
 */
export function allocatePayment(amount: bigint, docs: OpenDoc[], apply: ApplyMode) {
  const open = docs.filter((d) => d.outstanding > 0n).sort(byAge);
  if (apply.mode !== "oldest") {
    const first = apply.mode === "bill" ? `bill:${apply.billId}` : `challan:${apply.challanId}`;
    const i = open.findIndex((d) => d.key === first);
    if (i > 0) open.unshift(...open.splice(i, 1));
  }
  const parts: { ref: DocRef; amount: bigint }[] = [];
  let left = amount;
  for (const d of open) {
    if (left <= 0n) break;
    const take = d.outstanding < left ? d.outstanding : left;
    parts.push({ ref: d.ref, amount: take });
    left -= take;
  }
  return { parts, credit: left };
}

/** Use up unallocated credit against the oldest outstanding documents. */
export function applyCredit(docs: OpenDoc[], credit: bigint) {
  let left = credit;
  const out = docs.map((d) => ({ ...d })).sort(byAge);
  for (const d of out) {
    if (left <= 0n) break;
    const take = d.outstanding < left ? d.outstanding : left;
    d.outstanding -= take;
    left -= take;
  }
  return { docs: out, creditLeft: left };
}
