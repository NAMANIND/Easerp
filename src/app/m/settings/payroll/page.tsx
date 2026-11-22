"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import type { Settings } from "@/features/settings/hooks";
import { SaveBar, SettingsScreen } from "@/features/settings/mobile/settings-form";
import { AppBar } from "@/ui/mobile/app-bar";
import { Chip } from "@/ui/primitives/chip";
import { Field, Input } from "@/ui/primitives/input";

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MODES = [["CASH", "Cash"], ["UPI", "UPI"], ["BANK", "Bank"]] as const;

function Form({ s, save, disabled, busy }: { s: Settings; save: (p: Record<string, unknown>) => Promise<boolean>; disabled: boolean; busy: boolean }) {
  const router = useRouter();
  const [day, setDay] = useState(s.weekEndDay);
  const [hours, setHours] = useState(String(s.hoursPerDay));
  const [mult, setMult] = useState(String(Number(s.overtimeMultiplier)));
  const [mode, setMode] = useState(s.defaultPayMode === "CHEQUE" ? "BANK" : s.defaultPayMode);
  return (
    <>
      <main className="space-y-6 px-4 pb-32">
        <div><p className="mb-2 text-sm font-medium text-muted">Pay week ends on</p><div className="flex flex-wrap gap-2">{DAYS.map((d, i) => <Chip key={d} active={day === i} disabled={disabled} onClick={() => setDay(i)}>{d}</Chip>)}</div></div>
        <Field label="Working hours in a day"><Input value={hours} onChange={(e) => /^\d*$/.test(e.target.value) && setHours(e.target.value)} inputMode="numeric" disabled={disabled} /></Field>
        <Field label="Overtime multiplier (1 = same rate)"><Input value={mult} onChange={(e) => /^\d*(\.\d{0,2})?$/.test(e.target.value) && setMult(e.target.value)} inputMode="decimal" disabled={disabled} /></Field>
        <p className="-mt-3 text-xs text-muted">Overtime hour pays day rate ÷ hours × multiplier.</p>
        <div><p className="mb-2 text-sm font-medium text-muted">Usual payment mode</p><div className="flex gap-2">{MODES.map(([v, l]) => <Chip key={v} active={mode === v} disabled={disabled} onClick={() => setMode(v)}>{l}</Chip>)}</div></div>
      </main>
      <SaveBar disabled={disabled || !hours || Number(hours) < 1} busy={busy} onClick={async () => { if (await save({ weekEndDay: day, hoursPerDay: Number(hours), overtimeMultiplier: Number(mult) || 1, defaultPayMode: mode })) router.back(); }} />
    </>
  );
}

export default function PayrollSettings() {
  return (<><AppBar back title="Payroll rules" /><SettingsScreen>{(s, save, disabled, busy) => <Form s={s} save={save} disabled={disabled} busy={busy} />}</SettingsScreen></>);
}
