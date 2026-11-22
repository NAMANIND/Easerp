import { cn } from "../cn";

export const Card = ({ className, ...p }: React.HTMLAttributes<HTMLDivElement>) => (
  <div className={cn("rounded-card border border-border bg-bg p-4", className)} {...p} />
);
