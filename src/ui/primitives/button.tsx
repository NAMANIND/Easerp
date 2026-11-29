import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "../cn";

const button = cva(
  "inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition active:scale-[0.98] disabled:opacity-50 disabled:pointer-events-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand",
  {
    variants: {
      variant: {
        primary: "bg-brand text-brand-ink",
        soft: "bg-brand-soft text-brand",
        outline: "border border-border bg-bg text-ink",
        ghost: "text-muted",
        danger: "bg-danger text-white",
        dangerOutline: "border border-danger bg-bg text-danger",
      },
      size: { md: "h-12 px-5 text-base", sm: "h-9 px-3 text-sm", lg: "h-14 px-6 text-lg" },
      full: { true: "w-full" },
    },
    defaultVariants: { variant: "primary", size: "md" },
  },
);

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof button> {}

export function Button({ className, variant, size, full, ...props }: ButtonProps) {
  return <button className={cn(button({ variant, size, full }), className)} {...props} />;
}
