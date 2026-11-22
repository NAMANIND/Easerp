"use client";
import { ChevronDown } from "lucide-react";
import { cn } from "../cn";

/**
 * Dropdown with our own chevron, so the arrow sits the same distance from the edge in every browser.
 * `size="lg"` is the touch-sized one for mobile forms; `md` is the compact desktop one.
 */
type SelectProps = Omit<React.SelectHTMLAttributes<HTMLSelectElement>, "size"> & { size?: "md" | "lg"; wrapperClassName?: string };

/** Classes that position/size the control belong on the wrapper (so the arrow stays at the select's own edge). */
const LAYOUT = /^(w-|min-w-|max-w-|flex|basis-|grow|shrink|col-|row-|self-|m[trblxy]?-|-m[trblxy]?-)/;
const splitLayout = (className?: string) => {
  const layout: string[] = [], rest: string[] = [];
  for (const c of (className ?? "").split(/\s+/).filter(Boolean)) (LAYOUT.test(c) ? layout : rest).push(c);
  return { layout: layout.join(" "), rest: rest.join(" ") };
};

export function Select({ className, wrapperClassName, size = "lg", children, ...props }: SelectProps) {
  const { layout, rest } = splitLayout(className);
  return (
    <span className={cn("relative block", layout || "w-full", wrapperClassName)}>
      <select
        className={cn(
          "w-full cursor-pointer appearance-none truncate border border-border bg-bg text-ink outline-none focus:border-brand focus:ring-2 focus:ring-brand/20 disabled:cursor-not-allowed disabled:bg-surface disabled:text-muted",
          size === "lg" ? "h-12 rounded-xl pl-4 pr-11 text-base" : "h-10 rounded-lg pl-3 pr-9 text-sm",
          rest,
        )}
        {...props}
      >
        {children}
      </select>
      <ChevronDown aria-hidden size={size === "lg" ? 20 : 16} className={cn("pointer-events-none absolute top-1/2 -translate-y-1/2 text-muted", size === "lg" ? "right-4" : "right-3")} />
    </span>
  );
}
