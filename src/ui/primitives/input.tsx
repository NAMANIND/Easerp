import { cn } from "../cn";
import { DateInput } from "./date-field";

export function Field({ label, error, children }: { label?: string; error?: string; children: React.ReactNode }) {
  return (
    <label className="block space-y-1.5">
      {label && <span className="text-sm font-medium text-muted">{label}</span>}
      {children}
      {error && <span className="block text-sm text-danger">{error}</span>}
    </label>
  );
}

export function Input({ className, ...props }: React.InputHTMLAttributes<HTMLInputElement>) {
  if (props.type === "date" || props.type === "month") {
    const { type, size: _size, ...rest } = props;
    return <DateInput type={type as "date" | "month"} size="lg" className={className} {...rest} />;
  }
  return (
    <input
      className={cn(
        "h-12 w-full rounded-xl border border-border bg-bg px-4 text-base outline-none placeholder:text-muted/60 focus:border-brand focus:ring-2 focus:ring-brand/20",
        className,
      )}
      {...props}
    />
  );
}

/** Big rupee amount field. Holds the value as a string like "1234.50"; convert with toPaise() on submit. */
export function AmountInput({ value, onChange, autoFocus }: { value: string; onChange: (v: string) => void; autoFocus?: boolean }) {
  return (
    <div className="flex items-baseline gap-2 border-b border-border pb-2">
      <span className="text-3xl font-semibold text-muted">₹</span>
      <input
        inputMode="decimal"
        autoFocus={autoFocus}
        placeholder="0"
        value={value}
        onChange={(e) => {
          const v = e.target.value.replace(/[^0-9.]/g, "");
          if (/^\d*(\.\d{0,2})?$/.test(v)) onChange(v);
        }}
        className="w-full bg-transparent text-5xl font-semibold tracking-tight outline-none placeholder:text-border"
        aria-label="Amount"
      />
    </div>
  );
}
