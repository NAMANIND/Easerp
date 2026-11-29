import type { TenantCtx } from "../../auth/context";
import { db } from "../../db/client";
import { AppError } from "../../http/errors";
import { billingReport } from "../billing/reports";
import { moneyReport } from "../money/report.service";
import { getSummary } from "../payroll/reports.service";

/** A table cell: text, or money in paise (shown as ₹ in a PDF, plain rupees in a CSV). */
export type Cell = string | bigint | number;
export interface ReportSection { title: string; columns: string[]; rows: Cell[][] }
export interface ReportDoc { kind: ReportKind; title: string; firm: string; from: string; to: string; sections: ReportSection[] }
export const REPORT_KINDS = ["billing", "money", "payroll"] as const;
export type ReportKind = (typeof REPORT_KINDS)[number];

const kv = (title: string, rows: [string, Cell][]): ReportSection => ({ title, columns: ["Item", "Amount"], rows });
const day = (d: Date) => d.toISOString().slice(0, 10);

/** The same figures the report screens show, as plain tables, so the PDF and the CSV always agree with the screen. */
export async function buildReportDoc(ctx: TenantCtx, kind: ReportKind, from: Date, to: Date): Promise<ReportDoc> {
  const org = await db.organization.findUnique({ where: { id: ctx.orgId }, select: { name: true } });
  const base = { kind, firm: org?.name ?? "", from: day(from), to: day(to) };

  if (kind === "billing") {
    ctx.require("billing:view");
    const r = await billingReport(ctx, { from, to });
    return { ...base, title: "Billing report", sections: [
      kv("Sales and GST", [[`Sales (${r.sales.bills} bills)`, r.sales.total], ["Taxable value", r.sales.taxable], ["CGST", r.gst.cgst], ["SGST", r.gst.sgst], ["IGST", r.gst.igst], ["Total GST charged", r.sales.gst]]),
      kv("Money", [["Collected", r.collected.total], ["To receive", r.outstanding], ["Overdue", r.overdue]]),
      kv("Ageing of dues", [["Not yet due", r.aging.notDue], ["1-15 days late", r.aging.d1to15], ["16-30 days late", r.aging.d16to30], ["Over 30 days late", r.aging.d30plus]]),
      { title: "Sales by customer", columns: ["Customer", "Bills", "Sales"], rows: r.byCustomer.map((c) => [c.name, c.bills, c.total]) },
      { title: "Top items", columns: ["Item", "Sold", "Amount"], rows: r.topItems.map((i) => [i.name, Number(i.qty.toFixed(3)), i.amount]) },
    ].filter((s) => s.rows.length > 0) };
  }

  if (kind === "money") {
    ctx.require("money:view");
    const r = await moneyReport(ctx, { from, to });
    const ranked = (title: string, rows: { name: string; amount: bigint }[]): ReportSection => ({ title, columns: ["Name", "Amount"], rows: rows.map((x) => [x.name, x.amount]) });
    return { ...base, title: "Money report", sections: [
      kv("Summary", [["Money in", r.in], ["Money out", r.out], ["Net", r.net]]),
      ranked("Spent by category", r.byCategory), ranked("Spent by site", r.bySite), ranked("Paid to", r.byPayee),
      { title: "Contracts", columns: ["Contract", "Received", "Spent", "Left"], rows: r.contracts.map((c) => [c.name, c.received, c.spent, c.left]) },
      { title: "Money received and where it went", columns: ["Fund", "Received", "Spent", "Left"], rows: r.funds.map((f) => [f.name ?? "Fund", f.amount, f.spent, f.amount - f.spent]) },
      kv("Not traced to a fund", [[`${r.untraced.count} expenses`, r.untraced.amount]]),
      { title: "Credit purchases to pay", columns: ["Bought from", "Still to pay"], rows: r.payables.items.map((p) => [p.partyName, p.remaining]) },
    ].filter((s) => s.rows.length > 0 && !(s.title === "Not traced to a fund" && r.untraced.count === 0)) };
  }

  ctx.require("payroll:view");
  const r = await getSummary(ctx, { from, to } as never);
  return { ...base, title: "Payroll summary", sections: [
    kv("Totals", [["Earned", r.totals.earned], ["Bonus", r.totals.bonus], ["Advances", r.totals.advances], ["Paid", r.totals.paid]]),
    { title: "Cost per site", columns: ["Site", "Amount"], rows: r.costPerSite.map((c) => [c.siteName, c.amount]) },
    { title: "By worker", columns: ["Worker", "Days", "Earned", "Advances", "Paid", "Balance"], rows: r.workers.map((w) => [w.name, w.days, w.earned, w.advances, w.paid, w.balance]) },
  ].filter((s) => s.rows.length > 0) };
}

const esc = (v: string) => `"${v.replace(/"/g, '""')}"`;
const rupees = (p: bigint) => (Number(p) / 100).toFixed(2);
const plain = (c: Cell) => (typeof c === "bigint" ? rupees(c) : String(c));

/** CSV an accountant can open in Excel: one block per section, amounts in plain rupees. */
export function reportCsv(doc: ReportDoc): string {
  const lines = [`${esc(doc.title)},${esc(`${doc.from} to ${doc.to}`)}`, esc(doc.firm), ""];
  for (const s of doc.sections) {
    lines.push(esc(s.title), s.columns.map(esc).join(","), ...s.rows.map((r) => r.map((c) => esc(plain(c))).join(",")), "");
  }
  return "﻿" + lines.join("\r\n"); // BOM so Excel reads ₹ and Hindi names correctly
}

export function parseRange(from?: string, to?: string) {
  const now = new Date();
  const f = from ? new Date(from) : new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const t = to ? new Date(to) : now;
  if (Number.isNaN(f.getTime()) || Number.isNaN(t.getTime()) || f > t) throw new AppError("VALIDATION", "Check the dates", { from: "Invalid" });
  return { from: f, to: t };
}
