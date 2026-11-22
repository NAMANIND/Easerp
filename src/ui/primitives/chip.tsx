import { cn } from "../cn";

export function Chip({ active, className, ...p }: React.ButtonHTMLAttributes<HTMLButtonElement> & { active?: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      className={cn(
        "h-10 shrink-0 rounded-full border px-4 text-sm font-medium transition",
        active ? "border-brand bg-brand-soft text-brand" : "border-border bg-bg text-ink",
        className,
      )}
      {...p}
    />
  );
}
