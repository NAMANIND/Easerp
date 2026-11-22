import { formatINR } from "@/shared/money";
import { cn } from "../cn";

/** Amount in rupees from a paise string. tone="auto" colours by sign; "in"/"out" force green/red. */
export function Amount({ paise, tone = "none", className }: { paise: string | bigint | number; tone?: "none" | "auto" | "in" | "out"; className?: string }) {
  const v = BigInt(paise);
  const color = tone === "in" || (tone === "auto" && v > 0n) ? "text-success" : tone === "out" || (tone === "auto" && v < 0n) ? "text-danger" : "";
  return <span className={cn("tabular-nums", color, className)}>{tone === "in" ? "+" : tone === "out" ? "−" : ""}{formatINR(tone === "out" && v < 0n ? -v : v)}</span>;
}
