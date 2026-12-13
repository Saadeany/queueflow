"use client";

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { AlertTriangle, CheckCircle2, Info, RefreshCw, WifiOff, X, XCircle, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/cn";
import { Button } from "./button";

/* ---------- Toast ---------- */
type Tone = "success" | "error" | "info" | "warning";
interface ToastItem {
  id: number;
  tone: Tone;
  title: string;
  description?: string;
}
const ToastCtx = createContext<(t: Omit<ToastItem, "id">) => void>(() => {});
export const useToast = () => useContext(ToastCtx);

const toneStyles: Record<Tone, { icon: LucideIcon; cls: string }> = {
  success: { icon: CheckCircle2, cls: "text-ready" },
  error: { icon: XCircle, cls: "text-error" },
  warning: { icon: AlertTriangle, cls: "text-preparing" },
  info: { icon: Info, cls: "text-primary" },
};

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const push = useCallback((t: Omit<ToastItem, "id">) => {
    const id = Date.now() + Math.random();
    setItems((xs) => [...xs.slice(-3), { ...t, id }]);
    setTimeout(() => setItems((xs) => xs.filter((x) => x.id !== id)), t.tone === "error" ? 7000 : 4500);
  }, []);
  const value = useMemo(() => push, [push]);
  return (
    <ToastCtx.Provider value={value}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-20 z-[90] flex flex-col items-center gap-2 px-4 sm:bottom-6 sm:items-end sm:px-6" role="region" aria-label="Notifications" aria-live="polite">
        {items.map((t) => {
          const { icon: Icon, cls } = toneStyles[t.tone];
          return (
            <div key={t.id} role={t.tone === "error" ? "alert" : "status"} className="qf-rise pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-xl border border-line bg-elevated p-3.5 shadow-pop">
              <Icon className={cn("mt-0.5 size-5 shrink-0", cls)} aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-fg">{t.title}</p>
                {t.description && <p className="mt-0.5 text-sm text-muted">{t.description}</p>}
              </div>
              <button type="button" aria-label="Dismiss notification" onClick={() => setItems((xs) => xs.filter((x) => x.id !== t.id))} className="-m-1.5 inline-flex size-9 items-center justify-center rounded-md text-muted hover:text-fg">
                <X className="size-4" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastCtx.Provider>
  );
}

/* ---------- NotificationBanner ---------- */
const bannerTone: Record<Tone, string> = {
  success: "border-ready/30 bg-ready-soft text-ready-fg",
  error: "border-error/30 bg-error-soft text-error-fg",
  warning: "border-preparing/30 bg-preparing-soft text-preparing-fg",
  info: "border-primary/25 bg-primary-soft text-primary-text",
};

export function NotificationBanner({
  tone = "info",
  title,
  children,
  action,
  className,
  icon,
}: {
  tone?: Tone;
  title: string;
  children?: ReactNode;
  action?: ReactNode;
  className?: string;
  icon?: LucideIcon;
}) {
  const Icon = icon ?? toneStyles[tone].icon;
  return (
    <div role={tone === "error" ? "alert" : "status"} className={cn("flex flex-wrap items-start gap-3 rounded-xl border p-3.5", bannerTone[tone], className)}>
      <Icon className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold">{title}</p>
        {children && <div className="mt-0.5 text-sm opacity-90">{children}</div>}
      </div>
      {action}
    </div>
  );
}

export function PreviewBadge({ children = "Preview" }: { children?: ReactNode }) {
  return (
    <span className="inline-flex items-center rounded-full border border-preparing/30 bg-preparing-soft px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-preparing-fg">
      {children}
    </span>
  );
}

export function OfflineBanner() {
  return (
    <NotificationBanner tone="warning" icon={WifiOff} title="You're offline">
      Changes can&apos;t be saved until your connection is back. We&apos;ll reconnect automatically.
    </NotificationBanner>
  );
}

/* ---------- EmptyState / ErrorState ---------- */
export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
}: {
  icon: LucideIcon;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col items-center justify-center px-6 py-12 text-center", className)}>
      <span className="mb-4 inline-flex size-12 items-center justify-center rounded-full bg-neutral-soft text-muted">
        <Icon className="size-6" aria-hidden="true" />
      </span>
      <h3 className="text-base font-semibold text-fg">{title}</h3>
      {description && <p className="mt-1 max-w-sm text-sm text-muted">{description}</p>}
      {action && <div className="mt-5 flex flex-wrap justify-center gap-2">{action}</div>}
    </div>
  );
}

export function ErrorState({
  title = "Something went wrong",
  description = "We couldn't load this. Check your connection and try again.",
  onRetry,
  retrying,
  className,
  offline,
}: {
  title?: string;
  description?: string;
  onRetry?: () => void;
  retrying?: boolean;
  className?: string;
  offline?: boolean;
}) {
  const Icon = offline ? WifiOff : AlertTriangle;
  return (
    <div role="alert" className={cn("flex flex-col items-center justify-center px-6 py-12 text-center", className)}>
      <span className="mb-4 inline-flex size-12 items-center justify-center rounded-full bg-error-soft text-error-fg">
        <Icon className="size-6" aria-hidden="true" />
      </span>
      <h3 className="text-base font-semibold text-fg">{title}</h3>
      <p className="mt-1 max-w-sm text-sm text-muted">{description}</p>
      {onRetry && (
        <Button className="mt-5" loading={retrying} icon={<RefreshCw className="size-4" />} onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  );
}

export function PermissionDenied({ title = "You don't have access", description = "Your role doesn't include this area. Ask your business owner if you need access.", action }: { title?: string; description?: string; action?: ReactNode }) {
  return <EmptyState icon={AlertTriangle} title={title} description={description} action={action} />;
}

/* ---------- Skeleton ---------- */
export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden="true" className={cn("animate-pulse rounded-md bg-neutral-soft", className)} />;
}

export function LoadingSkeleton({ rows = 4, className }: { rows?: number; className?: string }) {
  return (
    <div className={cn("space-y-3", className)} role="status" aria-label="Loading">
      {Array.from({ length: rows }).map((_, i) => (
        <Skeleton key={i} className="h-16 w-full rounded-xl" />
      ))}
      <span className="sr-only">Loading…</span>
    </div>
  );
}
