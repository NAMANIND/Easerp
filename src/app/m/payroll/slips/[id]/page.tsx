"use client";
import { use } from "react";
import { Printer, Share2 } from "lucide-react";
import { useSlip } from "@/features/payroll/hooks";
import { entryLabel, shareText, slipText } from "@/features/payroll/statement-text";
import { shortDate, dateTime } from "@/shared/dates";
import { AppBar } from "@/ui/mobile/app-bar";
import { Badge, ListSkeleton } from "@/ui/mobile/list";
import { Amount } from "@/ui/mobile/money";
import { toast } from "@/ui/mobile/toast";
import { Button } from "@/ui/primitives/button";

/** Print only the slip: hide the app bar, tab bar and toasts. */
const PRINT_CSS = `@media print { header, nav, [aria-live], .no-print { display: none !important } body { background: #fff } main { padding: 0 !important } }`;

/** A pay slip: each line since the previous payout, balance before, amount paid, balance after. */
export default function SlipPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { data: s, isLoading } = useSlip(id);

  async function share() {
    if (!s) return;
    const res = await shareText(`Pay slip ${s.slipNo}`, slipText({ business: s.business.name, slipNo: s.slipNo, date: s.date, createdAt: s.createdAt, worker: s.worker.name, lines: s.lines, balanceBefore: s.balanceBefore, amountPaid: s.amountPaid, balanceAfter: s.balanceAfter }));
    if (res === "copied") toast("Slip copied");
    if (res === "failed") toast("Could not share", { tone: "error" });
  }

  return (
    <>
      <style>{PRINT_CSS}</style>
      <AppBar back title={s ? `Slip ${s.slipNo}` : "Pay slip"} />
      {isLoading || !s ? <ListSkeleton rows={4} /> : (
        <main className="space-y-5 px-4 pb-10">
          <div className="space-y-1 rounded-card border border-border p-5">
            <p className="text-lg font-bold">{s.business.name}</p>
            {s.business.address && <p className="text-sm text-muted">{s.business.address}</p>}
            <div className="flex items-start justify-between pt-3">
              <div><p className="text-xs uppercase tracking-wide text-muted">Pay slip</p><p className="font-semibold">{s.slipNo}</p></div>
              <div className="text-right"><p className="text-xs uppercase tracking-wide text-muted">Date</p><p className="font-semibold">{dateTime(s.date, s.createdAt)}</p></div>
            </div>
            <p className="pt-2 text-sm text-muted">Paid to</p>
            <p className="text-lg font-semibold">{s.worker.name}</p>
            {s.voided && <Badge tone="danger">Deleted</Badge>}
          </div>

          <div className="divide-y divide-border overflow-hidden rounded-card border border-border">
            <div className="flex justify-between bg-surface px-4 py-2 text-xs font-semibold uppercase tracking-wide text-muted"><span>Since last payout</span><span>Balance</span></div>
            {BigInt(s.openingBalance) !== 0n && (
              <div className="flex justify-between px-4 py-3 text-sm"><span className="text-muted">Brought forward</span><Amount paise={s.openingBalance} className="font-medium" /></div>
            )}
            {s.lines.length === 0 && <p className="px-4 py-3 text-sm text-muted">No other entries.</p>}
            {s.lines.map((l) => (
              <div key={l.id} className="flex items-center justify-between gap-3 px-4 py-3">
                <div className="min-w-0"><p className="font-medium">{entryLabel(l.type)}{l.bonusKind ? ` · ${l.bonusKind.toLowerCase()}` : ""}</p><p className="text-xs text-muted">{dateTime(l.date, l.createdAt)}{l.note ? ` · ${l.note}` : ""}</p></div>
                <div className="text-right"><Amount paise={l.amount} tone={BigInt(l.amount) > 0n ? "in" : "out"} className="font-semibold" /><p className="text-xs text-muted">bal <Amount paise={l.balanceAfter} /></p></div>
              </div>
            ))}
          </div>

          <div className="space-y-2 rounded-card border border-border p-5">
            <div className="flex justify-between"><span className="text-muted">Balance before</span><Amount paise={s.balanceBefore} className="font-medium" /></div>
            <div className="flex justify-between"><span className="font-semibold">Paid now ({s.mode.toLowerCase()})</span><Amount paise={s.amountPaid} className="text-xl font-bold" /></div>
            <div className="flex justify-between border-t border-border pt-2"><span className="text-muted">Balance after</span><Amount paise={s.balanceAfter} className="font-medium" /></div>
          </div>

          <div className="no-print grid grid-cols-2 gap-3">
            <Button variant="outline" onClick={() => window.print()}><Printer size={18} />Print</Button>
            <Button onClick={share}><Share2 size={18} />Share</Button>
          </div>
        </main>
      )}
    </>
  );
}
