import { cn } from "../cn";

/** Small coloured label used in desktop tables. */
export function Tag({ tone = "muted", children }: { tone?: "muted" | "success" | "warning" | "danger" | "brand"; children: React.ReactNode }) {
  const tones = { muted: "bg-surface text-muted", success: "bg-green-50 text-success", warning: "bg-amber-50 text-warning", danger: "bg-red-50 text-danger", brand: "bg-brand-soft text-brand" };
  return <span className={cn("inline-flex whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold", tones[tone])}>{children}</span>;
}

/** The trace chip for a transaction row: how far its money is tied to a fund. */
export function TraceTag({ direction, status, voided }: { direction: string; status: string; voided?: boolean }) {
  if (voided) return <Tag>Deleted</Tag>;
  if (direction === "OUT") return status === "TRACED" ? <Tag tone="success">Traced</Tag> : status === "PARTLY" ? <Tag tone="warning">Partly traced</Tag> : <Tag tone="danger">Not traced</Tag>;
  if (direction === "IN") return status === "FULLY_SPENT" ? <Tag>Fully spent</Tag> : <Tag tone="brand">Money left</Tag>;
  return null;
}
