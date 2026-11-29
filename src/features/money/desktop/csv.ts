import { shortTime } from "@/shared/dates";
import type { Txn } from "../types";

const esc = (v: string) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
const rupees = (p: string) => (Number(p) / 100).toFixed(2);

/** CSV text for a list of transactions (amount in rupees; direction OUT/TRANSFER shown by the Type column). */
export function txnsToCsv(rows: Txn[]): string {
  const head = ["Date", "Time", "Type", "Party", "Category", "Account", "Amount", "Fund tracing", "Source", "Note", "Deleted"];
  const lines = rows.map((t) => [
    t.date.slice(0, 10), t.createdAt ? shortTime(t.createdAt) : "", t.direction, t.counterpartyName ?? "", t.category?.name ?? "", t.account.name, rupees(t.amount),
    t.direction === "OUT" ? t.derived?.tracedStatus ?? "" : "", t.source, t.note ?? "", t.voidedAt ? `yes: ${t.voidReason ?? ""}` : "",
  ].map(esc).join(","));
  return [head.join(","), ...lines].join("\n");
}

export function downloadCsv(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url; a.download = name; a.click();
  URL.revokeObjectURL(url);
}
