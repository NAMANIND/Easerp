import { shortDate } from "@/shared/dates";
import { formatINR } from "@/shared/money";
import type { FundStatement } from "./types";
import { fundTypeLabel } from "./types";

/** Plain text of a fund statement, for the phone's share sheet (WhatsApp, SMS, notes). */
export function fundStatementText(s: FundStatement): string {
  const title = s.fund.name ?? s.source.counterpartyName ?? fundTypeLabel(s.fund.type);
  const lines = [
    `Fund: ${title}${s.fund.contract ? ` (${s.fund.contract.name})` : ""}`,
    `Received ${formatINR(s.received)} on ${shortDate(s.source.date)}${s.source.counterpartyName ? ` from ${s.source.counterpartyName}` : ""}`,
    `Spent ${formatINR(s.spent)} · Left ${formatINR(s.remaining)}`,
  ];
  if (s.expenses.length) {
    lines.push("", "Where it went:");
    for (const e of s.expenses) lines.push(`• ${shortDate(e.date)}  ${e.counterpartyName ?? e.category?.name ?? "Expense"}  ${formatINR(e.amount)}`);
  }
  if (s.untraced.count > 0) lines.push("", `${s.untraced.count} expense(s) are not traced to any fund.`);
  return lines.join("\n");
}

/** Share text through the native share sheet, or copy it when sharing is not available. Returns what happened. */
export async function shareText(title: string, text: string): Promise<"shared" | "copied" | "failed"> {
  try {
    if (typeof navigator !== "undefined" && navigator.share) { await navigator.share({ title, text }); return "shared"; }
    await navigator.clipboard.writeText(text);
    return "copied";
  } catch (e) {
    return (e as Error)?.name === "AbortError" ? "shared" : "failed";
  }
}
