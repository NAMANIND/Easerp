"use client";
import Link from "next/link";
import { use } from "react";
import { ArrowLeft, Printer, Share2 } from "lucide-react";
import { useSlip } from "@/features/payroll/hooks";
import { entryLabel, shareText, slipText } from "@/features/payroll/statement-text";
import { shortDate, dateTime } from "@/shared/dates";
import { Skeleton } from "@/ui/mobile/list";
import { Amount } from "@/ui/mobile/money";
import { toast } from "@/ui/mobile/toast";
import { Button } from "@/ui/primitives/button";
import { StatusPill } from "@/ui/desktop/page";

/** Hide the app chrome so only the slip prints. */
const PRINT_CSS = `@media print { aside, header, nav, [aria-live], .no-print { display: none !important } body { background: #fff } main { padding: 0 !important; max-width: none !important } .slip { border: 0 !important; box-shadow: none !important } }`;

/** A pay slip: every line since the previous payout, balance before, amount paid, balance after. */
export default function SlipPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { data: s, isLoading } = useSlip(id);

  async function share() {
    if (!s) return;
    const res = await shareText(`Pay slip ${s.slipNo}`, slipText({ business: s.business.name, slipNo: s.slipNo, date: s.date, createdAt: s.createdAt, worker: s.worker.name, lines: s.lines, balanceBefore: s.balanceBefore, amountPaid: s.amountPaid, balanceAfter: s.balanceAfter }));
    if (res === "copied") toast("Slip copied to clipboard");
    if (res === "failed") toast("Could not share", { tone: "error" });
  }

  return (
    <>
      <style>{PRINT_CSS}</style>
      <div className="no-print mb-4 flex items-center justify-between">
        <Link href={s ? `/payroll/workers/${s.worker.id}` : "/payroll/workers"} className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink"><ArrowLeft size={14} />{s ? s.worker.name : "Workers"}</Link>
        <div className="flex gap-2"><Button size="sm" variant="outline" disabled={!s} onClick={share}><Share2 size={14} />Share</Button><Button size="sm" disabled={!s} onClick={() => window.print()}><Printer size={14} />Print</Button></div>
      </div>
      {isLoading || !s ? <Skeleton className="mx-auto h-96 max-w-2xl rounded-2xl" /> : (
        <div className="slip mx-auto max-w-2xl rounded-2xl border border-border bg-bg p-8 shadow-sm">
          <div className="flex items-start justify-between gap-6 border-b border-border pb-5">
            <div><p className="text-xl font-bold">{s.business.name}</p>{s.business.address && <p className="text-sm text-muted">{s.business.address}</p>}{s.business.phone && <p className="text-sm text-muted">{s.business.phone}</p>}</div>
            <div className="text-right"><p className="text-xs uppercase tracking-wide text-muted">Pay slip</p><p className="text-lg font-semibold">{s.slipNo}</p><p className="text-sm text-muted">{dateTime(s.date, s.createdAt)}</p>{s.voided && <div className="mt-1"><StatusPill status="DISABLED" /> <span className="text-xs text-danger">Deleted</span></div>}</div>
          </div>
          <div className="py-5"><p className="text-xs uppercase tracking-wide text-muted">Paid to</p><p className="text-lg font-semibold">{s.worker.name}</p>{s.worker.phone && <p className="text-sm text-muted">{s.worker.phone}</p>}</div>

          <table className="w-full text-sm">
            <thead className="border-y border-border bg-surface/60 text-left text-xs font-semibold uppercase tracking-wide text-muted"><tr><th className="px-3 py-2">Date</th><th className="px-3 py-2">Since last payout</th><th className="px-3 py-2 text-right">Amount</th><th className="px-3 py-2 text-right">Balance</th></tr></thead>
            <tbody className="divide-y divide-border">
              {BigInt(s.openingBalance) !== 0n && <tr><td className="px-3 py-2.5" /><td className="px-3 py-2.5 text-muted">Brought forward</td><td /><td className="px-3 py-2.5 text-right"><Amount paise={s.openingBalance} className="font-medium" /></td></tr>}
              {s.lines.length === 0 && <tr><td colSpan={4} className="px-3 py-4 text-center text-muted">No other entries.</td></tr>}
              {s.lines.map((l) => (
                <tr key={l.id}><td className="px-3 py-2.5 text-muted">{dateTime(l.date, l.createdAt)}</td><td className="px-3 py-2.5"><span className="font-medium">{entryLabel(l.type)}{l.bonusKind ? ` · ${l.bonusKind.toLowerCase()}` : ""}</span>{l.note && <span className="text-muted"> · {l.note}</span>}</td>
                  <td className="px-3 py-2.5 text-right"><Amount paise={l.amount} tone={BigInt(l.amount) > 0n ? "in" : "out"} className="font-medium" /></td><td className="px-3 py-2.5 text-right text-muted"><Amount paise={l.balanceAfter} /></td></tr>
              ))}
            </tbody>
          </table>

          <div className="ml-auto mt-6 w-72 space-y-2 text-sm">
            <div className="flex justify-between"><span className="text-muted">Balance before</span><Amount paise={s.balanceBefore} className="font-medium" /></div>
            <div className="flex justify-between border-y border-border py-2.5"><span className="font-semibold">Paid now ({s.mode.toLowerCase()})</span><Amount paise={s.amountPaid} className="text-xl font-bold" /></div>
            <div className="flex justify-between"><span className="text-muted">Balance after</span><Amount paise={s.balanceAfter} className="font-medium" /></div>
          </div>
          <p className="mt-10 text-right text-xs text-muted">Receiver&apos;s signature ____________________</p>
        </div>
      )}
    </>
  );
}
