"use client";

import { useRef, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight, Inbox, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/cn";
import { Button } from "./button";
import { EmptyState, ErrorState, Skeleton } from "./feedback";

/* ---------- Badges ---------- */
export type Tone = "success" | "warning" | "danger" | "neutral" | "info";
const toneCls: Record<Tone, string> = {
  success: "bg-ready-soft text-ready-fg",
  warning: "bg-preparing-soft text-preparing-fg",
  danger: "bg-error-soft text-error-fg",
  neutral: "bg-neutral-soft text-muted",
  info: "bg-primary-soft text-primary-text",
};
const dotCls: Record<Tone, string> = {
  success: "bg-ready",
  warning: "bg-preparing",
  danger: "bg-error",
  neutral: "bg-muted",
  info: "bg-primary",
};

export function Badge({ tone = "neutral", children, dot = true, className }: { tone?: Tone; children: ReactNode; dot?: boolean; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold", toneCls[tone], className)}>
      {dot && <span className={cn("size-1.5 rounded-full", dotCls[tone])} aria-hidden="true" />}
      {children}
    </span>
  );
}

const STATUS: Record<string, [Tone, string]> = {
  preparing: ["warning", "Preparing"],
  ready: ["success", "Ready"],
  completed: ["neutral", "Collected"],
  cancelled: ["danger", "Cancelled"],
  active: ["success", "Active"],
  inactive: ["neutral", "Inactive"],
  invited: ["info", "Invited"],
  deactivated: ["neutral", "Deactivated"],
  suspended: ["danger", "Suspended"],
  pending: ["warning", "Pending"],
  expired: ["neutral", "Expired"],
  revoked: ["danger", "Revoked"],
  accepted: ["success", "Accepted"],
  online: ["success", "Online"],
  offline: ["danger", "Offline"],
  never: ["neutral", "Never connected"],
  paid: ["success", "Paid"],
  failed: ["danger", "Failed"],
  refunded: ["neutral", "Refunded"],
  delivered: ["success", "Delivered"],
  not_enabled: ["neutral", "Not enabled"],
  denied: ["warning", "Permission denied"],
  success: ["success", "Success"],
  denied_access: ["danger", "Denied"],
  open: ["warning", "Open"],
  resolved: ["success", "Resolved"],
  in_progress: ["info", "In progress"],
  trial: ["info", "Trial"],
  flagged: ["warning", "Flagged"],
};

export function StatusBadge({ status, label, className }: { status: string; label?: string; className?: string }) {
  const [tone, text] = STATUS[status] ?? ["neutral" as Tone, status];
  return <Badge tone={tone} className={className}>{label ?? text}</Badge>;
}

/* ---------- Tabs ---------- */
export function Tabs<T extends string>({
  tabs,
  value,
  onChange,
  label,
  className,
}: {
  tabs: { id: T; label: string; count?: number }[];
  value: T;
  onChange: (id: T) => void;
  label: string;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    const i = tabs.findIndex((t) => t.id === value);
    const n = tabs[(i + (e.key === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length];
    onChange(n.id);
    requestAnimationFrame(() => ref.current?.querySelector<HTMLElement>(`[data-tab="${n.id}"]`)?.focus());
  };
  return (
    <div ref={ref} role="tablist" aria-label={label} onKeyDown={onKey} className={cn("scrollbar-thin flex gap-1 overflow-x-auto", className)}>
      {tabs.map((t) => {
        const sel = t.id === value;
        return (
          <button
            key={t.id}
            data-tab={t.id}
            role="tab"
            type="button"
            aria-selected={sel}
            tabIndex={sel ? 0 : -1}
            onClick={() => onChange(t.id)}
            className={cn(
              "inline-flex min-h-11 shrink-0 items-center gap-2 rounded-lg px-3.5 text-sm font-medium transition-colors",
              sel ? "bg-primary-soft text-primary-text" : "text-muted hover:bg-neutral-soft hover:text-fg",
            )}
          >
            {t.label}
            {t.count !== undefined && (
              <span className={cn("rounded-full px-1.5 py-0.5 text-xs tabular-nums", sel ? "bg-primary/15" : "bg-neutral-soft")}>{t.count}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}

/* ---------- Pagination ---------- */
export function Pagination({ page, pageCount, total, pageSize, onPage }: { page: number; pageCount: number; total: number; pageSize: number; onPage: (p: number) => void }) {
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(total, page * pageSize);
  return (
    <nav aria-label="Pagination" className="flex items-center justify-between gap-3 border-t border-line px-4 py-3">
      <p className="text-sm text-muted" aria-live="polite">
        {from}–{to} of {total}
      </p>
      <div className="flex items-center gap-1">
        <Button size="sm" variant="secondary" disabled={page <= 1} onClick={() => onPage(page - 1)} aria-label="Previous page" icon={<ChevronLeft className="size-4" />}>
          <span className="hidden sm:inline">Previous</span>
        </Button>
        <span className="px-2 text-sm text-muted tabular-nums">
          {page} / {pageCount}
        </span>
        <Button size="sm" variant="secondary" disabled={page >= pageCount} onClick={() => onPage(page + 1)} aria-label="Next page">
          <span className="hidden sm:inline">Next</span>
          <ChevronRight className="size-4" />
        </Button>
      </div>
    </nav>
  );
}

/* ---------- DataTable ---------- */
export interface Column<T> {
  key: string;
  header: ReactNode;
  cell: (row: T) => ReactNode;
  className?: string;
  hideBelow?: "sm" | "md" | "lg";
  align?: "right";
}
const hide = { sm: "hidden sm:table-cell", md: "hidden md:table-cell", lg: "hidden lg:table-cell" };

export function DataTable<T>({
  columns,
  rows,
  rowKey,
  caption,
  loading,
  error,
  onRetry,
  empty,
  pageSize = 10,
  onRowClick,
}: {
  columns: Column<T>[];
  rows: T[];
  rowKey: (r: T) => string | number;
  caption: string;
  loading?: boolean;
  error?: boolean;
  onRetry?: () => void;
  empty?: ReactNode;
  pageSize?: number;
  onRowClick?: (r: T) => void;
}) {
  const [page, setPage] = useState(1);
  const pageCount = Math.max(1, Math.ceil(rows.length / pageSize));
  const p = Math.min(page, pageCount);
  const slice = rows.slice((p - 1) * pageSize, p * pageSize);

  if (error) return <ErrorState onRetry={onRetry} />;
  if (!loading && rows.length === 0) return <>{empty ?? <EmptyState icon={Inbox} title="Nothing here yet" />}</>;

  return (
    <div>
      <div className="scrollbar-thin overflow-x-auto">
        <table className="w-full min-w-[34rem] text-left text-sm">
          <caption className="sr-only">{caption}</caption>
          <thead>
            <tr className="border-b border-line text-xs uppercase tracking-wide text-muted">
              {columns.map((c) => (
                <th key={c.key} scope="col" className={cn("px-4 py-3 font-semibold", c.hideBelow && hide[c.hideBelow], c.align === "right" && "text-right")}>
                  {c.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {loading
              ? Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i}>
                    {columns.map((c) => (
                      <td key={c.key} className={cn("px-4 py-4", c.hideBelow && hide[c.hideBelow])}>
                        <Skeleton className="h-4 w-full max-w-32" />
                      </td>
                    ))}
                  </tr>
                ))
              : slice.map((r) => (
                  <tr
                    key={rowKey(r)}
                    onClick={onRowClick ? (e) => { if (!(e.target as HTMLElement).closest('button,a,input,select,[role="menu"]')) onRowClick(r); } : undefined}
                    onKeyDown={onRowClick ? (e) => { if (e.key === "Enter" && e.target === e.currentTarget) onRowClick(r); } : undefined}
                    tabIndex={onRowClick ? 0 : undefined}
                    className={cn("transition-colors hover:bg-neutral-soft/60", onRowClick && "cursor-pointer focus-visible:bg-neutral-soft")}
                  >
                    {columns.map((c) => (
                      <td key={c.key} className={cn("px-4 py-3.5 align-middle", c.hideBelow && hide[c.hideBelow], c.align === "right" && "text-right", c.className)}>
                        {c.cell(r)}
                      </td>
                    ))}
                  </tr>
                ))}
          </tbody>
        </table>
      </div>
      {!loading && rows.length > pageSize && <Pagination page={p} pageCount={pageCount} total={rows.length} pageSize={pageSize} onPage={setPage} />}
    </div>
  );
}

/* ---------- Cards ---------- */
export function Card({ children, className, as: Tag = "section" }: { children: ReactNode; className?: string; as?: "section" | "div" | "article" }) {
  return <Tag className={cn("rounded-2xl border border-line bg-surface shadow-card", className)}>{children}</Tag>;
}

export function MetricCard({
  label,
  value,
  hint,
  icon: Icon,
  loading,
  tone = "neutral",
}: {
  label: string;
  value: ReactNode;
  hint?: string;
  icon?: LucideIcon;
  loading?: boolean;
  tone?: "neutral" | "warning" | "success" | "danger";
}) {
  return (
    <Card as="div" className="p-4 sm:p-5">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm text-muted">{label}</p>
        {Icon && (
          <span className={cn("inline-flex size-8 items-center justify-center rounded-lg", tone === "warning" ? "bg-preparing-soft text-preparing-fg" : tone === "success" ? "bg-ready-soft text-ready-fg" : tone === "danger" ? "bg-error-soft text-error-fg" : "bg-primary-soft text-primary-text")}>
            <Icon className="size-4" aria-hidden="true" />
          </span>
        )}
      </div>
      {loading ? <Skeleton className="mt-3 h-8 w-20" /> : <p className="mt-2 text-2xl font-semibold tracking-tight text-fg tabular-nums sm:text-[28px]">{value}</p>}
      {hint && !loading && <p className="mt-1 text-xs text-muted">{hint}</p>}
    </Card>
  );
}

export function ChartCard({
  title,
  description,
  actions,
  children,
  loading,
  error,
  onRetry,
  className,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
  children: ReactNode;
  loading?: boolean;
  error?: boolean;
  onRetry?: () => void;
  className?: string;
}) {
  return (
    <Card className={cn("p-5", className)}>
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-fg">{title}</h2>
          {description && <p className="mt-0.5 text-sm text-muted">{description}</p>}
        </div>
        {actions}
      </div>
      {error ? <ErrorState onRetry={onRetry} className="py-8" /> : loading ? <Skeleton className="h-64 w-full rounded-xl" /> : children}
    </Card>
  );
}
