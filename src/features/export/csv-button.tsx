"use client";
import { useState } from "react";
import { Download, Loader2 } from "lucide-react";
import { saveBlob, saveCsv } from "@/shared/csv";
import { toast } from "@/ui/mobile/toast";

/** App-bar button: loads every matching row, saves them as a CSV. */
export function CsvButton({ filename, load }: { filename: string; load: () => Promise<{ header: string[]; rows: (string | number)[][] } | { text: string; count: number }> }) {
  const [busy, setBusy] = useState(false);
  async function run() {
    setBusy(true);
    try { const r = await load();
      if ("text" in r) { saveBlob(filename, new Blob(["\uFEFF" + r.text], { type: "text/csv;charset=utf-8" })); toast(`Saved ${r.count} rows`); }
      else { saveCsv(filename, r.header, r.rows); toast(`Saved ${r.rows.length} rows`); } }
    catch { toast("Could not export", { tone: "error" }); }
    setBusy(false);
  }
  return (
    <button onClick={() => void run()} disabled={busy} aria-label="Download CSV" className="grid size-11 place-items-center rounded-full text-brand active:bg-surface disabled:opacity-50">
      {busy ? <Loader2 size={20} className="animate-spin" /> : <Download size={20} />}
    </button>
  );
}
