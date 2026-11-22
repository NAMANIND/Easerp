"use client";
import { useRouter } from "next/navigation";
import { ChevronLeft } from "lucide-react";

/**
 * Top app bar. `large` shows a big left-aligned title (tab screens); otherwise a compact bar with a back button
 * (pushed screens). `action` goes on the right.
 */
export function AppBar({ title, subtitle, large, back, action }: { title: string; subtitle?: string; large?: boolean; back?: boolean; action?: React.ReactNode }) {
  const router = useRouter();
  return (
    <header className="app-chrome pt-safe sticky top-0 z-30 bg-bg/95 backdrop-blur">
      <div className="flex h-14 items-center gap-1 px-3">
        {back ? (
          <button onClick={() => router.back()} aria-label="Back" className="-ml-1 grid size-11 place-items-center rounded-full text-ink active:bg-surface">
            <ChevronLeft size={28} />
          </button>
        ) : null}
        {!large && <h1 className="min-w-0 flex-1 truncate text-lg font-semibold">{title}</h1>}
        {large && <div className="flex-1" />}
        {action}
      </div>
      {large && (
        <div className="px-5 pb-3">
          <h1 className="text-3xl font-bold tracking-tight">{title}</h1>
          {subtitle && <p className="text-sm text-muted">{subtitle}</p>}
        </div>
      )}
    </header>
  );
}
