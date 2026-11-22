import { cn } from "./cn";

/** The Easerp mark: a bold E made of three bars, with a small coin dot. Same drawing as src/app/icon.svg. */
export function LogoMark({ size = 40, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 512 512" role="img" aria-label="Easerp" className={cn("shrink-0", className)}>
      <defs>
        <linearGradient id="easerp-logo-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#14b8a6" />
          <stop offset="1" stopColor="#0f766e" />
        </linearGradient>
      </defs>
      <rect width="512" height="512" rx="116" fill="url(#easerp-logo-g)" />
      <g fill="#ffffff">
        <rect x="146" y="146" width="56" height="220" rx="28" />
        <rect x="146" y="146" width="220" height="56" rx="28" />
        <rect x="146" y="228" width="150" height="56" rx="28" />
        <rect x="146" y="310" width="220" height="56" rx="28" />
      </g>
      <circle cx="352" cy="256" r="28" fill="#99f6e4" />
    </svg>
  );
}
