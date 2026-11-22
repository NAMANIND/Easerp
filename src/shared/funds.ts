/** Pure fund maths shared by the server (posting) and the mobile form (preview). */
export interface FundBalance { fundTxnId: string; remaining: bigint }

/** Split `amount` across funds in the given order (oldest first). Leftover = "general funds". */
export function spillAcrossFunds(amount: bigint, funds: FundBalance[]) {
  const parts: { fundTxnId: string; amount: bigint }[] = [];
  let left = amount;
  for (const f of funds) {
    if (left <= 0n) break;
    if (f.remaining <= 0n) continue;
    const take = f.remaining < left ? f.remaining : left;
    parts.push({ fundTxnId: f.fundTxnId, amount: take });
    left -= take;
  }
  return { parts, general: left };
}
