import { formatINR } from "@/shared/money";
import { shortDate } from "@/shared/dates";

const LABEL: Record<string, string> = { EARNING: "Day earning", BONUS: "Bonus", CASH_RETURNED: "Cash returned", CORRECTION: "Correction", ADVANCE: "Advance", PAYOUT: "Payout" };
export const entryLabel = (type: string) => LABEL[type] ?? type;

export interface StatementRow { type: string; amount: string; date: string; note: string | null; balanceAfter: string; voidedAt: string | null }

/** Plain text of a worker statement for WhatsApp / share sheet. */
export function statementText(input: { worker: string; business?: string; range: string; rows: StatementRow[]; balance: string }): string {
  const lines = input.rows
    .filter((r) => !r.voidedAt)
    .map((r) => `${shortDate(r.date)}  ${entryLabel(r.type)}${r.note ? ` (${r.note})` : ""}  ${formatINR(r.amount)}  → ${formatINR(r.balanceAfter)}`);
  const bal = BigInt(input.balance);
  return [
    input.business ? `${input.business}` : null,
    `Statement: ${input.worker} · ${input.range}`,
    "",
    ...(lines.length ? lines : ["No entries"]),
    "",
    bal >= 0n ? `We owe ${input.worker}: ${formatINR(bal)}` : `${input.worker} owes: ${formatINR(-bal)}`,
  ].filter((l) => l !== null).join("\n");
}

/** Plain text of a pay slip. */
export function slipText(s: { business: string; slipNo: string; date: string; worker: string; lines: { type: string; amount: string; date: string; balanceAfter: string }[]; balanceBefore: string; amountPaid: string; balanceAfter: string }): string {
  return [
    `${s.business} · Pay slip ${s.slipNo}`,
    `${s.worker} · ${shortDate(s.date)}`,
    "",
    ...s.lines.map((l) => `${shortDate(l.date)}  ${entryLabel(l.type)}  ${formatINR(l.amount)}`),
    "",
    `Balance before: ${formatINR(s.balanceBefore)}`,
    `Paid now: ${formatINR(s.amountPaid)}`,
    `Balance after: ${formatINR(s.balanceAfter)}`,
  ].join("\n");
}

/** Use the phone's share sheet; fall back to copying the text. */
export async function shareText(title: string, text: string): Promise<"shared" | "copied" | "failed"> {
  try {
    if (typeof navigator !== "undefined" && navigator.share) { await navigator.share({ title, text }); return "shared"; }
    await navigator.clipboard.writeText(text);
    return "copied";
  } catch (e) {
    return (e as Error)?.name === "AbortError" ? "shared" : "failed";
  }
}
