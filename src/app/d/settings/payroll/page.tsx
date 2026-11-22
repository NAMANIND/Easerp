"use client";
import { useState } from "react";
import { FormFooter, OwnerNotice, SettingsLoader } from "@/features/settings/desktop/kit";
import type { Settings } from "@/features/settings/hooks";
import { DField, DInput } from "@/ui/desktop/controls";
import { PageHeader, Panel } from "@/ui/desktop/page";
import { Button } from "@/ui/primitives/button";
import { Chip } from "@/ui/primitives/chip";

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MODES = [["CASH", "Cash"], ["UPI", "UPI"], ["BANK", "Bank"]] as const;

function Form({ s, save, disabled, busy }: { s: Settings; save: (p: Record<string, unknown>) => Promise<boolean>; disabled: boolean; busy: boolean }) {
  const [day, setDay] = useState(s.weekEndDay);
  const [hours, setHours] = useState(String(s.hoursPerDay));
  const [mult, setMult] = useState(String(Number(s.overtimeMultiplier)));
  const [mode, setMode] = useState(s.defaultPayMode === "CHEQUE" ? "BANK" : s.defaultPayMode);
  return (
    <div className="max-w-3xl space-y-6">
      <Panel title="Pay week">
        <div className="p-5"><p className="mb-2 text-sm font-medium">Pay week ends on</p><div className="flex flex-wrap gap-2">{DAYS.map((d, i) => <Chip key={d} active={day === i} disabled={disabled} onClick={() => setDay(i)}>{d}</Chip>)}</div>
          <p className="mt-2 text-xs text-muted">Weekly workers become due on this day.</p></div>
      </Panel>
      <Panel title="Overtime and payment">
        <div className="grid gap-4 p-5 sm:grid-cols-2">
          <DField label="Working hours in a day"><DInput value={hours} onChange={(e) => /^\d*$/.test(e.target.value) && setHours(e.target.value)} inputMode="numeric" disabled={disabled} /></DField>
          <DField label="Overtime multiplier" hint="1 = same rate. An overtime hour pays day rate ÷ hours × multiplier."><DInput value={mult} onChange={(e) => /^\d*(\.\d{0,2})?$/.test(e.target.value) && setMult(e.target.value)} inputMode="decimal" disabled={disabled} /></DField>
          <div className="sm:col-span-2"><p className="mb-2 text-sm font-medium">Usual payment mode</p><div className="flex gap-2">{MODES.map(([v, l]) => <Chip key={v} active={mode === v} disabled={disabled} onClick={() => setMode(v)}>{l}</Chip>)}</div></div>
        </div>
      </Panel>
      <FormFooter><Button size="sm" disabled={disabled || busy || !hours || Number(hours) < 1} onClick={() => save({ weekEndDay: day, hoursPerDay: Number(hours), overtimeMultiplier: Number(mult) || 1, defaultPayMode: mode })}>{busy ? "Saving…" : "Save changes"}</Button></FormFooter>
    </div>
  );
}

export default function PayrollSettings() {
  return (
    <>
      <PageHeader title="Payroll rules" description="Pay week, working hours and overtime." />
      <SettingsLoader>{(s, save, disabled, busy) => (<>{disabled && <OwnerNotice what="payroll rules" />}<Form s={s} save={save} disabled={disabled} busy={busy} /></>)}</SettingsLoader>
    </>
  );
}
