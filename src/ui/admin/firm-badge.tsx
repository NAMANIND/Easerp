import { cn } from "../cn";

/** Small pill marking a client's first firm. */
export function PrimaryBadge({ className }: { className?: string }) {
  return <span className={cn("inline-flex rounded-full bg-brand-soft px-2 py-0.5 text-[11px] font-semibold text-brand", className)}>Primary</span>;
}

export const firmsText = (used: number, limit: number) => `${used} of ${limit} firm${limit === 1 ? "" : "s"}`;
