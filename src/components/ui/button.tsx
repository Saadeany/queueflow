import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/cn";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger" | "success";
export type ButtonSize = "sm" | "md" | "lg";

const variants: Record<ButtonVariant, string> = {
  primary: "bg-primary text-primary-fg hover:bg-primary-hover active:brightness-95 shadow-card",
  secondary: "bg-surface text-fg border border-line-strong hover:bg-neutral-soft active:bg-line shadow-card",
  ghost: "text-fg hover:bg-neutral-soft active:bg-line",
  danger: "bg-error text-white hover:brightness-95 active:brightness-90 shadow-card [[data-theme=dark]_&]:text-[#2b0a0a]",
  success: "bg-ready text-white hover:brightness-95 active:brightness-90 shadow-card [[data-theme=dark]_&]:text-[#052e16]",
};
const sizes: Record<ButtonSize, string> = {
  sm: "min-h-10 px-3.5 text-sm",
  md: "min-h-11 px-4 text-sm",
  lg: "min-h-14 px-6 text-base font-semibold",
};

export function buttonClass({ variant = "secondary", size = "md", className }: { variant?: ButtonVariant; size?: ButtonSize; className?: string } = {}) {
  return cn(
    "inline-flex items-center justify-center gap-2 rounded-lg font-medium whitespace-nowrap transition-colors select-none",
    "disabled:cursor-not-allowed disabled:opacity-50 aria-disabled:cursor-not-allowed aria-disabled:opacity-50",
    variants[variant],
    sizes[size],
    className,
  );
}

export function Spinner({ className }: { className?: string }) {
  return (
    <svg className={cn("size-4 animate-spin", className)} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="3" opacity="0.25" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

export function Button({
  variant = "secondary",
  size = "md",
  loading,
  icon,
  className,
  children,
  disabled,
  type = "button",
  ...props
}: ComponentProps<"button"> & { variant?: ButtonVariant; size?: ButtonSize; loading?: boolean; icon?: ReactNode }) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={buttonClass({ variant, size, className })}
      {...props}
    >
      {loading ? <Spinner /> : icon}
      {children}
    </button>
  );
}

export function IconButton({
  label,
  children,
  className,
  variant = "ghost",
  type = "button",
  ...props
}: ComponentProps<"button"> & { label: string; variant?: "ghost" | "secondary" }) {
  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      className={cn(
        "inline-flex size-11 shrink-0 items-center justify-center rounded-lg text-muted transition-colors hover:text-fg disabled:opacity-50",
        variant === "ghost" ? "hover:bg-neutral-soft active:bg-line" : "border border-line-strong bg-surface shadow-card hover:bg-neutral-soft",
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}
