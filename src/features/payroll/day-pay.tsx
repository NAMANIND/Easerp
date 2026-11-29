"use client";
import { RotateCcw } from "lucide-react";
import type { AttendanceRow } from "@/features/payroll/types";
import { formatINR } from "@/shared/money";

const toRupees = (paise: string | null) => (paise ? String(Number(paise) / 100) : "");

/** What a worker earns for the marked day: the site rate by default, editable for this day only. */
export function dayPayState(w: AttendanceRow, edit: string | undefined) {
  const value = edit ?? toRupees(w.ratePerDay);
  const siteRupees = toRupees(w.siteRatePerDay);
  const changed = value !== "" && siteRupees !== "" && Number(value) !== Number(siteRupees);
  return { value, siteRupees, changed };
}

export function DayPay({ w, edit, onEdit, canEdit, siteName, compact, half }: {
  w: AttendanceRow; edit: string | undefined; onEdit: (v: string | undefined) => void; canEdit: boolean; siteName: string; compact?: boolean; /** Marked Half: the worker earns half of the full-day pay. */ half?: boolean;
}) {
  const { value, siteRupees, changed } = dayPayState(w, edit);
  const note = !siteRupees ? "No site rate" : changed ? `Changed for today · ${siteName} rate ${formatINR(BigInt(w.siteRatePerDay!))}` : `From ${siteName} rate`;
  return (
    <div className={compact ? "space-y-0.5" : "flex items-center justify-between gap-3 text-sm"}>
      {!compact && <span className="text-muted">{half ? "Full-day pay" : "Pay for the day"}</span>}
      <div className={compact ? "" : "text-right"}>
        <div className="flex items-center justify-end gap-1">
          {canEdit ? (
            <label className="flex items-center rounded-lg border border-border bg-bg px-2 focus-within:border-brand">
              <span className="text-muted">₹</span>
              <input inputMode="decimal" aria-label={`Pay for the day for ${w.name}`} value={value} onChange={(e) => onEdit(e.target.value.replace(/[^\d.]/g, ""))}
                className={compact ? "h-8 w-20 bg-transparent px-1 text-right text-[13px] tabular-nums outline-none" : "h-9 w-24 bg-transparent px-1 text-right font-semibold tabular-nums outline-none"} />
            </label>
          ) : <span className="font-semibold tabular-nums">{value ? `₹${value}` : "—"}</span>}
          {canEdit && changed && <button type="button" aria-label="Use the site rate" title="Use the site rate" onClick={() => onEdit(siteRupees)} className="grid size-7 place-items-center rounded-md text-muted hover:text-brand"><RotateCcw size={14} /></button>}
        </div>
        <p className={`text-[11px] ${changed ? "text-warning" : "text-muted"}`}>{note}</p>
        {half && Number(value) > 0 && <p className="text-[11px] font-semibold text-ink">Half day: earns ₹{Number((Number(value) / 2).toFixed(2))}</p>}
      </div>
    </div>
  );
}
