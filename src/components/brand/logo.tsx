import { cn } from "@/lib/cn";

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={cn("size-8", className)} aria-hidden="true">
      <rect width="32" height="32" rx="9" fill="var(--primary)" />
      <circle cx="9.5" cy="16" r="2.6" fill="var(--primary-fg)" opacity="0.55" />
      <circle cx="16" cy="16" r="2.6" fill="var(--primary-fg)" opacity="0.8" />
      <path d="M21.5 10.5 L25.5 16 L21.5 21.5" fill="none" stroke="var(--primary-fg)" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Logo({ className, compact }: { className?: string; compact?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <LogoMark />
      {!compact && <span className="text-[17px] font-semibold tracking-tight text-fg">QueueFlow</span>}
    </span>
  );
}

/** Tenant monogram used on customer and display surfaces. */
export function BrandMonogram({ name, color, className }: { name: string; color: string; className?: string }) {
  return (
    <span className={cn("inline-flex size-10 shrink-0 items-center justify-center rounded-xl text-sm font-bold text-white", className)} style={{ background: color }} aria-hidden="true">
      {name
        .split(/\s+/)
        .filter((w) => w.toLowerCase() !== "the")
        .map((w) => w[0])
        .slice(0, 2)
        .join("")
        .toUpperCase()}
    </span>
  );
}
