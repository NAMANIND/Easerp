"use client";
import { Skeleton } from "@/ui/mobile/list";
import { Delta, Sparkline } from "./charts";

/** A headline number with change vs the last period and a tiny trend line. */
export function KpiCard({ label, value, now, before, goodWhen, spark, color, loading }: {
  label: string; value?: React.ReactNode; now?: number; before?: number; goodWhen?: "up" | "down" | "neutral";
  spark?: { data: ({ date: string } & Record<string, number | string>)[]; key: string }; color: string; loading?: boolean;
}) {
  return (
    <div className="overflow-hidden rounded-xl border border-border bg-bg">
      <div className="p-5 pb-2">
        <p className="text-sm text-muted">{label}</p>
        {loading ? <Skeleton className="mt-2 h-8 w-28" /> : <p className="mt-1 text-3xl font-semibold tracking-tight tabular-nums">{value}</p>}
        <div className="mt-1.5 h-5">{!loading && now !== undefined && before !== undefined && <Delta now={now} before={before} goodWhen={goodWhen} />}</div>
      </div>
      <div className="px-1 pb-1">{spark && !loading ? <Sparkline data={spark.data} dataKey={spark.key} color={color} /> : <div className="h-12" />}</div>
    </div>
  );
}
