import { openShare } from "@/features/share/store";
import { formatINR } from "@/shared/money";
import { dateTime } from "@/shared/dates";

const LABEL: Record<string, string> = { EARNING: "Day earning", BONUS: "Bonus", CASH_RETURNED: "Cash returned", CORRECTION: "Correction", ADVANCE: "Advance", PAYOUT: "Payout" };
export const entryLabel = (type: string) => LABEL[type] ?? type;

export interface StatementRow { type: string; amount: string; date: string; createdAt?: string; note: string | null; balanceAfter: string; voidedAt: string | null }

/** Plain text of a worker statement for WhatsApp / share sheet. */
export function statementText(input: { worker: string; business?: string; range: string; rows: StatementRow[]; balance: string }): string {
  const lines = input.rows
    .filter((r) => !r.voidedAt)
    .map((r) => `${dateTime(r.date, r.createdAt)}  ${entryLabel(r.type)}${r.note ? ` (${r.note})` : ""}  ${formatINR(r.amount)}  → ${formatINR(r.balanceAfter)}`);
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
export function slipText(s: { business: string; slipNo: string; date: string; createdAt?: string; worker: string; lines: { type: string; amount: string; date: string; createdAt?: string; balanceAfter: string }[]; balanceBefore: string; amountPaid: string; balanceAfter: string }): string {
  return [
    `${s.business} · Pay slip ${s.slipNo}`,
    `${s.worker} · ${dateTime(s.date, s.createdAt)}`,
    "",
    ...s.lines.map((l) => `${dateTime(l.date, l.createdAt)}  ${entryLabel(l.type)}  ${formatINR(l.amount)}`),
    "",
    `Balance before: ${formatINR(s.balanceBefore)}`,
    `Paid now: ${formatINR(s.amountPaid)}`,
    `Balance after: ${formatINR(s.balanceAfter)}`,
  ].join("\n");
}

/** Opens the share menu (WhatsApp, Email, Copy, device share). Kept as a function so existing callers keep working. */
export async function shareText(title: string, text: string, phone?: string | null): Promise<"shared" | "copied" | "failed"> {
  openShare({ title, text, phone });
  return "shared";
}
