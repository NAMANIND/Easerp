"use client";
import Link from "next/link";
import { useEffect } from "react";
import { AlertTriangle, SearchX } from "lucide-react";
import { cn } from "./cn";
import { Button } from "./primitives/button";

/** Friendly full-section error. `compact` for the mobile column, default for desktop and the root. */
export function ErrorView({ error, retry, compact }: { error?: unknown; retry?: () => void; compact?: boolean }) {
  useEffect(() => { if (error) console.error(error); }, [error]);
  return (
    <div role="alert" className={cn("mx-auto flex flex-col items-center gap-3 px-6 text-center", compact ? "max-w-sm py-24" : "max-w-md py-32")}>
      <span className="grid size-14 place-items-center rounded-full bg-red-50 text-danger"><AlertTriangle size={26} /></span>
      <h1 className="text-xl font-semibold">Something went wrong</h1>
      <p className="text-sm text-muted">We could not show this page. Nothing you entered has been lost. Please try again.</p>
      <div className="mt-2 flex gap-2">
        {retry && <Button size="sm" onClick={retry}>Try again</Button>}
        <Link href="/" className="inline-flex h-9 items-center rounded-xl border border-border px-3 text-sm font-semibold">Go to home</Link>
      </div>
    </div>
  );
}

export function NotFoundView({ compact }: { compact?: boolean }) {
  return (
    <div className={cn("mx-auto flex flex-col items-center gap-3 px-6 text-center", compact ? "max-w-sm py-24" : "max-w-md py-32")}>
      <span className="grid size-14 place-items-center rounded-full bg-surface text-muted"><SearchX size={26} /></span>
      <h1 className="text-xl font-semibold">Page not found</h1>
      <p className="text-sm text-muted">The page you are looking for does not exist, or it was moved.</p>
      <Link href="/" className="mt-2 inline-flex h-9 items-center rounded-xl bg-brand px-4 text-sm font-semibold text-brand-ink">Go to home</Link>
    </div>
  );
}

export function PageSkeleton({ compact }: { compact?: boolean }) {
  return (
    <div className={cn("animate-pulse space-y-4 p-5", compact ? "" : "mx-auto max-w-5xl p-8")} aria-busy="true" aria-label="Loading">
      <div className="h-7 w-48 rounded-lg bg-surface" />
      <div className="h-4 w-72 rounded-lg bg-surface" />
      <div className="grid gap-3 pt-4 sm:grid-cols-2">{[0, 1, 2, 3].map((i) => <div key={i} className="h-24 rounded-card bg-surface" />)}</div>
    </div>
  );
}
