"use client";
import { ResponsiveContainer } from "recharts";
import { cn } from "./cn";

/**
 * A small chart kit in the style of shadcn/ui charts: Recharts underneath, series colours supplied as CSS
 * variables (`var(--color-<key>)`), and one shared tooltip look.
 */
export type ChartConfig = Record<string, { label: string; color: string }>;

export function ChartContainer({ config, className, children }: { config: ChartConfig; className?: string; children: React.ReactElement }) {
  const vars = Object.fromEntries(Object.entries(config).map(([k, v]) => [`--color-${k}`, v.color])) as React.CSSProperties;
  return (
    <div style={vars} className={cn("h-64 w-full text-xs [&_.recharts-cartesian-axis-tick_text]:fill-[var(--color-muted)] [&_.recharts-cartesian-grid_line]:stroke-[var(--color-border)]", className)}>
      <ResponsiveContainer width="100%" height="100%">{children}</ResponsiveContainer>
    </div>
  );
}

interface TooltipPayload { name?: string | number; value?: number | string; color?: string; dataKey?: string | number; payload?: Record<string, unknown> }

/** The hover card. `format` turns a value into text; `labelFormat` turns the x value (a date or month) into a heading. */
export function ChartTooltipContent({ active, payload, label, config, format, labelFormat }: {
  active?: boolean; payload?: TooltipPayload[]; label?: string | number; config?: ChartConfig;
  format: (v: number) => string; labelFormat?: (v: string) => string;
}) {
  if (!active || !payload?.length) return null;
  const heading = label !== undefined ? (labelFormat ? labelFormat(String(label)) : String(label)) : (payload[0]?.name as string | undefined);
  return (
    <div className="min-w-40 rounded-lg border border-border bg-bg px-3 py-2.5 text-xs shadow-lg">
      {heading && <p className="mb-1.5 font-semibold">{heading}</p>}
      <div className="space-y-1">
        {payload.map((p) => {
          const key = String(p.dataKey ?? p.name);
          const cfg = config?.[key];
          return (
            <div key={key} className="flex items-center justify-between gap-6">
              <span className="flex items-center gap-2 text-muted"><span className="size-2.5 rounded-[3px]" style={{ background: p.color ?? cfg?.color }} />{cfg?.label ?? String(p.name)}</span>
              <span className="font-semibold tabular-nums">{format(Number(p.value ?? 0))}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** Legend row shown above or beside a chart. */
export function ChartLegend({ config, className }: { config: ChartConfig; className?: string }) {
  return (
    <div className={cn("flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted", className)}>
      {Object.entries(config).map(([k, v]) => <span key={k} className="flex items-center gap-1.5"><span className="size-2.5 rounded-[3px]" style={{ background: v.color }} />{v.label}</span>)}
    </div>
  );
}
