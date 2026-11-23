"use client";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import type { Statement } from "@/features/billing/types";
import { useSettings } from "@/features/settings/hooks";
import { dateTime, shortDate } from "@/shared/dates";
import { formatINR } from "@/shared/money";
import { useMe } from "@/shared/use-me";

export interface StatementBusiness { name: string; address?: string | null; gstin?: string | null; phone?: string | null }

const inr = (p: string | bigint) => formatINR(p, { decimals: true });

/** Self-contained print styles. The statement prints from a hidden frame, so none of the app (sidebar, tab bar) can leak into it. */
const CSS = `
  @page { size: A4; margin: 14mm; }
  * { box-sizing: border-box; }
  body { margin: 0; font-family: Inter, "Helvetica Neue", Arial, sans-serif; color: #0f172a; font-size: 12px; line-height: 1.45; }
  .head { display: flex; justify-content: space-between; gap: 24px; border-bottom: 2px solid #0f766e; padding-bottom: 10px; margin-bottom: 14px; }
  .biz { font-size: 16px; font-weight: 700; }
  .muted { color: #64748b; }
  h1 { font-size: 18px; margin: 0 0 2px; }
  .cust { display: flex; justify-content: space-between; gap: 24px; margin-bottom: 14px; }
  .box { border: 1px solid #e2e8f0; border-radius: 6px; padding: 8px 12px; min-width: 170px; }
  .box b { font-size: 15px; display: block; }
  table { width: 100%; border-collapse: collapse; }
  th { text-align: left; background: #f1f5f9; padding: 6px 8px; font-size: 11px; text-transform: uppercase; letter-spacing: .03em; color: #475569; }
  td { padding: 6px 8px; border-bottom: 1px solid #e2e8f0; vertical-align: top; }
  th.r, td.r { text-align: right; font-variant-numeric: tabular-nums; }
  tr { break-inside: avoid; }
  tfoot td { font-weight: 700; border-top: 2px solid #0f172a; border-bottom: 0; }
  .total { display: flex; justify-content: flex-end; margin: 14px 0; }
  .total .box { background: #f0fdfa; border-color: #99f6e4; }
  h2 { font-size: 11px; text-transform: uppercase; letter-spacing: .05em; color: #64748b; margin: 18px 0 6px; }
  .age td { text-align: right; border: 1px solid #e2e8f0; }
  .age th { text-align: right; }
  .foot { margin-top: 24px; font-size: 10px; color: #94a3b8; text-align: center; }
`;

/** The printable customer statement: business header, customer, ledger with running balance, closing balance and ageing. */
export function StatementDocument({ s, business }: { s: Statement; business: StatementBusiness }) {
  const totalDebit = s.entries.reduce((n, e) => n + BigInt(e.debit), 0n);
  const totalCredit = s.entries.reduce((n, e) => n + BigInt(e.credit), 0n);
  const opening = s.entries.find((e) => e.kind === "opening");
  const owes = BigInt(s.credit) <= 0n;
  const today = new Date().toISOString().slice(0, 10);
  const first = s.entries[0]?.date;
  return (
    <div>
      <style>{CSS}</style>
      <div className="head">
        <div>
          <div className="biz">{business.name}</div>
          {business.address && <div className="muted">{business.address}</div>}
          <div className="muted">{[business.gstin && `GSTIN ${business.gstin}`, business.phone && `Phone ${business.phone}`].filter(Boolean).join(" · ")}</div>
        </div>
        <div style={{ textAlign: "right" }}>
          <h1>Statement of account</h1>
          <div className="muted">{first ? `${shortDate(first)} to ` : "Up to "}{shortDate(today)}</div>
        </div>
      </div>

      <div className="cust">
        <div>
          <div className="muted">Customer</div>
          <div style={{ fontSize: 15, fontWeight: 700 }}>{s.customer.name}</div>
          {s.customer.phone && <div>Phone {s.customer.phone}</div>}
          {s.customer.gstin && <div>GSTIN {s.customer.gstin}</div>}
        </div>
        <div className="box"><span className="muted">Opening balance</span><b>{inr(opening ? opening.debit : "0")}</b></div>
      </div>

      <table>
        <thead><tr><th>Date</th><th>Details</th><th className="r">Debit</th><th className="r">Credit</th><th className="r">Balance</th></tr></thead>
        <tbody>
          {s.entries.map((e, i) => (
            <tr key={i}>
              <td>{dateTime(e.date, e.createdAt)}</td><td>{e.label}</td>
              <td className="r">{BigInt(e.debit) > 0n ? inr(e.debit) : ""}</td><td className="r">{BigInt(e.credit) > 0n ? inr(e.credit) : ""}</td><td className="r">{inr(e.balance)}</td>
            </tr>
          ))}
          {s.entries.length === 0 && <tr><td colSpan={5} className="muted">No entries yet.</td></tr>}
        </tbody>
        <tfoot><tr><td colSpan={2}>Total</td><td className="r">{inr(totalDebit)}</td><td className="r">{inr(totalCredit)}</td><td /></tr></tfoot>
      </table>

      <div className="total"><div className="box"><span className="muted">{owes ? "Balance due" : "Advance credit"}</span><b>{inr(owes ? s.balance : s.credit)}</b></div></div>

      <h2>Ageing of what is due</h2>
      <table className="age">
        <thead><tr><th>Not yet due</th><th>1–15 days</th><th>16–30 days</th><th>Over 30 days</th></tr></thead>
        <tbody><tr><td>{inr(s.aging.notDue)}</td><td>{inr(s.aging.d1to15)}</td><td>{inr(s.aging.d16to30)}</td><td>{inr(s.aging.d30plus)}</td></tr></tbody>
      </table>
      <div className="foot">Printed on {shortDate(today)} · {business.name}</div>
    </div>
  );
}

/** Print a statement from a hidden frame (works the same on mobile and desktop; the app's own chrome is never in it). */
export function printStatement(s: Statement, business: StatementBusiness) {
  const frame = document.createElement("iframe");
  frame.setAttribute("aria-hidden", "true");
  frame.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0;";
  document.body.appendChild(frame);
  const doc = frame.contentDocument;
  const win = frame.contentWindow;
  if (!doc || !win) { frame.remove(); return; }
  doc.title = `Statement - ${s.customer.name}`;
  const mount = doc.createElement("div");
  doc.body.appendChild(mount);
  const root = createRoot(mount);
  flushSync(() => root.render(<StatementDocument s={s} business={business} />));
  win.focus();
  win.print();
  setTimeout(() => { root.unmount(); frame.remove(); }, 60_000);
}

/** `const print = usePrintStatement(); print(statement)`: fills in the business header from your settings. */
export function usePrintStatement() {
  const { data: settings } = useSettings();
  const { data: me } = useMe();
  return (s: Statement) => printStatement(s, { name: settings?.legalName || me?.org.name || "", address: settings?.address, gstin: settings?.gstin, phone: settings?.phone });
}
