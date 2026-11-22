"use client";
import { useRouter } from "next/navigation";
import { ChevronLeft } from "lucide-react";

/**
 * Top app bar. `large` shows a big left-aligned title (tab screens); otherwise a compact bar with a back button
 * (pushed screens). `action` goes on the right.
 */
export function AppBar({ title, subtitle, large, back, action }: { title: string; subtitle?: string; large?: boolean; back?: boolean; action?: React.ReactNode }) {
  const router = useRouter();
  if (large) {
    // Large title screens: the action sits on the same line as the title, on the right.
    return (
      <header className="app-chrome pt-safe sticky top-0 z-30 bg-bg/95 backdrop-blur">
        <div className="flex items-center justify-between gap-3 px-5 pb-1 pt-4">
          <div className="min-w-0">
            <h1 className="truncate text-3xl font-bold tracking-tight">{title}</h1>
            {subtitle && <p className="truncate text-sm text-muted">{subtitle}</p>}
          </div>
          {action && <div className="-mr-2 shrink-0">{action}</div>}
        </div>
        <div className="h-2" />
      </header>
    );
  }

  return (
    <header className="app-chrome pt-safe sticky top-0 z-30 bg-bg/95 backdrop-blur">
      <div className="flex h-14 items-center gap-1 px-3">
        {back ? (
          <button onClick={() => router.back()} aria-label="Back" className="-ml-1 grid size-11 place-items-center rounded-full text-ink active:bg-surface">
            <ChevronLeft size={28} />
          </button>
        ) : null}
        <h1 className="min-w-0 flex-1 truncate text-lg font-semibold">{title}</h1>
        {action}
      </div>
    </header>
  );
}
