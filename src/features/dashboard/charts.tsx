"use client";
import { useId } from "react";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, Tooltip, XAxis, YAxis } from "recharts";
import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import { ChartContainer, ChartLegend, ChartTooltipContent, type ChartConfig } from "@/ui/chart";
import { cn } from "@/ui/cn";
import { bucketLabel, compactINR, fullINR, percentChange } from "./format";

export interface Series { key: string; label: string; color: string }
type Row = { date: string } & Record<string, number | string>;

const NoData = () => <div className="pointer-events-none absolute inset-0 grid place-items-center text-sm text-muted">Nothing recorded in this period</div>;
const hasValues = (data: Row[], keys: string[]) => data.some((r) => keys.some((k) => Number(r[k]) !== 0));
const configOf = (series: Series[]): ChartConfig => Object.fromEntries(series.map((s) => [s.key, { label: s.label, color: s.color }]));
const cssSafe = (s: string) => s.replace(/[^a-zA-Z0-9_-]/g, "");

/** Soft gradient area chart (one or more series), like the shadcn "area" examples. */
export function AreaTrend({ data, series, height = "h-64", legend = true }: { data: Row[]; series: Series[]; height?: string; legend?: boolean }) {
  const id = cssSafe(useId());
  const config = configOf(series);
  return (
    <div className="relative">
      {legend && series.length > 1 && <ChartLegend config={config} className="mb-2" />}
      <ChartContainer config={config} className={height}>
        <AreaChart data={data} margin={{ left: 0, right: 8, top: 8, bottom: 0 }} accessibilityLayer>
          <defs>
            {series.map((s) => (
              <linearGradient key={s.key} id={`${id}-${s.key}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor={`var(--color-${s.key})`} stopOpacity={0.32} />
                <stop offset="95%" stopColor={`var(--color-${s.key})`} stopOpacity={0.02} />
              </linearGradient>
            ))}
          </defs>
          <CartesianGrid vertical={false} strokeDasharray="3 3" />
          <XAxis dataKey="date" tickLine={false} axisLine={false} tickMargin={8} minTickGap={36} tickFormatter={bucketLabel} />
          <YAxis tickLine={false} axisLine={false} width={52} tickFormatter={compactINR} />
          <Tooltip cursor={{ stroke: "var(--color-border)" }} content={<ChartTooltipContent config={config} format={fullINR} labelFormat={bucketLabel} />} />
          {series.map((s) => (
            <Area key={s.key} dataKey={s.key} type="monotone" stroke={`var(--color-${s.key})`} strokeWidth={2} fill={`url(#${id}-${s.key})`} dot={false} activeDot={{ r: 4 }} isAnimationActive={false} />
          ))}
        </AreaChart>
      </ChartContainer>
      {!hasValues(data, series.map((s) => s.key)) && <NoData />}
    </div>
  );
}

/** Rounded bars over time. */
export function BarTrend({ data, series, height = "h-56" }: { data: Row[]; series: Series[]; height?: string }) {
  const config = configOf(series);
  return (
    <div className="relative">
      <ChartContainer config={config} className={height}>
        <BarChart data={data} margin={{ left: 0, right: 8, top: 8, bottom: 0 }} accessibilityLayer>
          <CartesianGrid vertical={false} strokeDasharray="3 3" />
          <XAxis dataKey="date" tickLine={false} axisLine={false} tickMargin={8} minTickGap={36} tickFormatter={bucketLabel} />
          <YAxis tickLine={false} axisLine={false} width={52} tickFormatter={compactINR} />
          <Tooltip cursor={{ fill: "var(--color-surface)" }} content={<ChartTooltipContent config={config} format={fullINR} labelFormat={bucketLabel} />} />
          {series.map((s) => <Bar key={s.key} dataKey={s.key} fill={`var(--color-${s.key})`} radius={[4, 4, 0, 0]} maxBarSize={28} isAnimationActive={false} />)}
        </BarChart>
      </ChartContainer>
      {!hasValues(data, series.map((s) => s.key)) && <NoData />}
    </div>
  );
}

export const PALETTE = ["var(--chart-1)", "var(--chart-3)", "var(--chart-4)", "var(--chart-5)", "var(--chart-2)", "var(--chart-6)"];

/** Donut with the total in the middle and a legend list beside it. */
export function Donut({ items, centerLabel = "Total" }: { items: { name: string; value: number }[]; centerLabel?: string }) {
  const total = items.reduce((s, i) => s + i.value, 0);
  const config: ChartConfig = Object.fromEntries(items.map((i, n) => [`c${n}`, { label: i.name, color: PALETTE[n % PALETTE.length]! }]));
  return (
    <div>
      <div className="relative mx-auto h-48 w-48">
        <ChartContainer config={config} className="h-48">
          <PieChart>
            <Tooltip content={<ChartTooltipContent format={fullINR} />} />
            <Pie data={items} dataKey="value" nameKey="name" innerRadius={58} outerRadius={86} paddingAngle={items.length > 1 ? 2 : 0} strokeWidth={0} isAnimationActive={false}>
              {items.map((_, n) => <Cell key={n} fill={PALETTE[n % PALETTE.length]} />)}
            </Pie>
          </PieChart>
        </ChartContainer>
        <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
          <div><p className="text-lg font-semibold tabular-nums">{compactINR(total)}</p><p className="text-xs text-muted">{centerLabel}</p></div>
        </div>
      </div>
      <ul className="mt-4 space-y-2">
        {items.map((i, n) => (
          <li key={i.name} className="flex items-center justify-between gap-3 text-sm">
            <span className="flex min-w-0 items-center gap-2"><span className="size-2.5 shrink-0 rounded-[3px]" style={{ background: PALETTE[n % PALETTE.length] }} /><span className="truncate">{i.name}</span></span>
            <span className="shrink-0 tabular-nums text-muted">{total ? Math.round((i.value / total) * 100) : 0}% · <span className="font-medium text-ink">{compactINR(i.value)}</span></span>
          </li>
        ))}
        {items.length === 0 && <li className="py-6 text-center text-sm text-muted">No spending in this period</li>}
      </ul>
    </div>
  );
}

/** Tiny trend line for a KPI card. */
export function Sparkline({ data, dataKey, color }: { data: Row[]; dataKey: string; color: string }) {
  const id = cssSafe(useId());
  return (
    <ChartContainer config={{ [dataKey]: { label: dataKey, color } }} className="h-12">
      <AreaChart data={data} margin={{ top: 4, right: 0, bottom: 0, left: 0 }}>
        <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={color} stopOpacity={0.3} /><stop offset="100%" stopColor={color} stopOpacity={0} /></linearGradient></defs>
        <Area dataKey={dataKey} type="monotone" stroke={color} strokeWidth={1.75} fill={`url(#${id})`} dot={false} isAnimationActive={false} />
      </AreaChart>
    </ChartContainer>
  );
}

/** "+12% vs last period". `goodWhen` says whether going up is good news (income) or bad news (costs). */
export function Delta({ now, before, goodWhen = "up" }: { now: number; before: number; goodWhen?: "up" | "down" | "neutral" }) {
  const pct = percentChange(now, before);
  if (pct === null) return <span className="text-xs text-muted">No earlier data</span>;
  const up = pct > 0.5, down = pct < -0.5;
  const good = goodWhen === "neutral" ? null : goodWhen === "up" ? up : down;
  const bad = goodWhen === "neutral" ? null : goodWhen === "up" ? down : up;
  const Icon = up ? ArrowUpRight : down ? ArrowDownRight : Minus;
  return (
    <span className="inline-flex items-center gap-1 text-xs">
      <span className={cn("inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 font-semibold", good ? "bg-green-50 text-success" : bad ? "bg-red-50 text-danger" : "bg-surface text-muted")}>
        <Icon size={12} />{Math.abs(Math.round(pct))}%
      </span>
      <span className="text-muted">vs last period</span>
    </span>
  );
}
