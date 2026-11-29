import { openShare } from "@/features/share/store";
import { dateTime } from "@/shared/dates";
import { formatINR } from "@/shared/money";
import type { FundStatement } from "./types";
import { fundTypeLabel } from "./types";

/** Plain text of a fund statement, for the phone's share sheet (WhatsApp, SMS, notes). */
export function fundStatementText(s: FundStatement): string {
  const title = s.fund.name ?? s.source.counterpartyName ?? fundTypeLabel(s.fund.type);
  const lines = [
    `Fund: ${title}${s.fund.contract ? ` (${s.fund.contract.name})` : ""}`,
    `Received ${formatINR(s.received)} on ${dateTime(s.source.date, s.source.createdAt)}${s.source.counterpartyName ? ` from ${s.source.counterpartyName}` : ""}`,
    `Spent ${formatINR(s.spent)} · Left ${formatINR(s.remaining)}`,
  ];
  if (s.expenses.length) {
    lines.push("", "Where it went:");
    for (const e of s.expenses) lines.push(`• ${dateTime(e.date, e.createdAt)}  ${e.counterpartyName ?? e.category?.name ?? "Expense"}  ${formatINR(e.amountFromFund ?? e.amount)}${e.amountFromFund && e.amountFromFund !== e.amount ? ` (of ${formatINR(e.amount)} total)` : ""}`);
  }
  if (s.untraced.count > 0) lines.push("", `${s.untraced.count} expense(s) are not traced to any fund.`);
  return lines.join("\n");
}

/** Opens the share menu (WhatsApp, Email, Copy, device share). Kept as a function so existing callers keep working. */
export async function shareText(title: string, text: string, phone?: string | null): Promise<"shared" | "copied" | "failed"> {
  openShare({ title, text, phone });
  return "shared";
}
