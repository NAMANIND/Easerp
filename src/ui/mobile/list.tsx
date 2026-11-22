import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { cn } from "../cn";

/** Grouped list container (iOS-style inset card). */
export function Section({ title, action, children, className }: { title?: string; action?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn("space-y-2", className)}>
      {(title || action) && (
        <div className="flex items-center justify-between px-5">
          <h2 className="text-xs font-semibold uppercase tracking-wide text-muted">{title}</h2>
          {action}
        </div>
      )}
      <div className="mx-4 divide-y divide-border overflow-hidden rounded-card border border-border bg-bg">{children}</div>
    </section>
  );
}

export function Avatar({ name, tone = "brand" }: { name: string; tone?: "brand" | "muted" }) {
  const initials = name.split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("");
  return (
    <span className={cn("grid size-11 shrink-0 place-items-center rounded-full text-sm font-semibold", tone === "brand" ? "bg-brand-soft text-brand" : "bg-surface text-muted")}>{initials || "?"}</span>
  );
}

/** One tappable row: leading (avatar/icon), title + subtitle, trailing value/badge. */
export function Row({ href, onClick, leading, title, subtitle, trailing, chevron = true }: {
  href?: string; onClick?: () => void; leading?: React.ReactNode; title: React.ReactNode; subtitle?: React.ReactNode; trailing?: React.ReactNode; chevron?: boolean;
}) {
  const inner = (
    <div className="flex min-h-[64px] items-center gap-3 px-4 py-3 transition active:bg-surface">
      {leading}
      <div className="min-w-0 flex-1">
        <div className="truncate text-base font-medium">{title}</div>
        {subtitle && <div className="truncate text-sm text-muted">{subtitle}</div>}
      </div>
      {trailing && <div className="shrink-0 text-right">{trailing}</div>}
      {(href || onClick) && chevron && <ChevronRight size={18} className="shrink-0 text-muted/60" />}
    </div>
  );
  if (href) return <Link href={href}>{inner}</Link>;
  if (onClick) return <button onClick={onClick} className="block w-full text-left">{inner}</button>;
  return inner;
}

export function Badge({ tone = "muted", children }: { tone?: "muted" | "success" | "danger" | "warning" | "brand"; children: React.ReactNode }) {
  const tones = {
    muted: "bg-surface text-muted", success: "bg-green-50 text-success", danger: "bg-red-50 text-danger",
    warning: "bg-amber-50 text-warning", brand: "bg-brand-soft text-brand",
  };
  return <span className={cn("inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold", tones[tone])}>{children}</span>;
}

export function EmptyState({ icon, title, hint, action }: { icon?: React.ReactNode; title: string; hint?: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 px-8 py-16 text-center">
      {icon && <div className="mb-2 grid size-16 place-items-center rounded-full bg-surface text-muted">{icon}</div>}
      <p className="text-lg font-semibold">{title}</p>
      {hint && <p className="text-sm text-muted">{hint}</p>}
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("relative overflow-hidden rounded-lg bg-surface before:absolute before:inset-0 before:-translate-x-full before:animate-[shimmer_1.4s_infinite] before:bg-gradient-to-r before:from-transparent before:via-white/70 before:to-transparent", className)} />;
}

export function ListSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div className="mx-4 divide-y divide-border overflow-hidden rounded-card border border-border">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-3 px-4 py-3">
          <Skeleton className="size-11 rounded-full" />
          <div className="flex-1 space-y-2"><Skeleton className="h-4 w-1/2" /><Skeleton className="h-3 w-1/3" /></div>
        </div>
      ))}
    </div>
  );
}
