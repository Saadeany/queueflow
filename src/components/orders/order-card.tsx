"use client";

import { Bell, BellOff, CheckCheck, CheckCircle2, MoreHorizontal, QrCode, XCircle } from "lucide-react";
import type { OrderDTO } from "@/lib/types";
import { cn } from "@/lib/cn";
import { clock, elapsed, duration } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Dropdown, type MenuItem } from "@/components/ui/overlay";
import { StatusBadge } from "@/components/ui/data";

export function OrderCard({
  order,
  now,
  pending,
  highlight,
  canCancel,
  showBranch,
  onReady,
  onComplete,
  onCancel,
  onShowQr,
}: {
  order: OrderDTO;
  now: number;
  pending?: boolean;
  highlight?: boolean;
  canCancel?: boolean;
  showBranch?: boolean;
  onReady: (o: OrderDTO) => void;
  onComplete: (o: OrderDTO) => void;
  onCancel: (o: OrderDTO) => void;
  onShowQr: (o: OrderDTO) => void;
}) {
  const created = new Date(order.createdAt).getTime();
  const waiting = now - created;
  const active = order.status === "preparing" || order.status === "ready";
  const late = order.status === "preparing" && waiting > 10 * 60_000;
  const slow = order.status === "preparing" && waiting > 5 * 60_000;

  const items: MenuItem[] = [{ label: "Show QR on this device", icon: <QrCode />, onSelect: () => onShowQr(order), disabled: !active }];
  if (canCancel && active) items.push({ label: "Cancel order", icon: <XCircle />, tone: "danger", onSelect: () => onCancel(order), separatorBefore: true });

  return (
    <article
      aria-label={`Order ${order.posNumber}, ${order.status}`}
      className={cn(
        "relative rounded-2xl border bg-surface p-4 shadow-card transition-shadow sm:p-5",
        order.status === "ready" ? "border-ready/40" : order.status === "cancelled" ? "border-line opacity-75" : "border-line",
        highlight && "ring-2 ring-primary",
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-wide text-muted">POS order{showBranch ? ` · ${order.branchName}` : ""}</p>
          <p className="mt-0.5 truncate text-3xl font-bold tracking-tight text-fg tabular-nums">{order.posNumber}</p>
        </div>
        <div className="flex items-center gap-1">
          <StatusBadge status={order.status} className="px-3 py-1.5 text-sm" />
          <Dropdown ariaLabel={`More actions for order ${order.posNumber}`} items={items} triggerClassName="inline-flex size-11 items-center justify-center rounded-lg text-muted hover:bg-neutral-soft hover:text-fg" trigger={<MoreHorizontal className="size-5" />} />
        </div>
      </div>

      <dl className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1 text-sm">
        <div className="flex gap-1.5">
          <dt className="text-muted">Created</dt>
          <dd className="font-medium text-fg tabular-nums">{clock(order.createdAt)}</dd>
        </div>
        <div className="flex gap-1.5">
          <dt className="text-muted">{order.status === "ready" ? "Prepared in" : order.status === "cancelled" ? "Open for" : "Elapsed"}</dt>
          <dd className={cn("font-medium tabular-nums", late ? "text-error-fg" : slow ? "text-preparing-fg" : "text-fg")}>
            {order.status === "ready" ? duration(order.prepSeconds) : elapsed(waiting)}
            {late && <span className="sr-only"> (overdue)</span>}
          </dd>
        </div>
        {order.status === "preparing" && (
          <div className="flex items-center gap-1.5 text-muted">
            {order.subscribers > 0 ? <Bell className="size-3.5 text-primary" aria-hidden="true" /> : <BellOff className="size-3.5" aria-hidden="true" />}
            <dd>{order.subscribers > 0 ? "Notifications on" : "No notifications"}</dd>
          </div>
        )}
      </dl>

      {order.status === "preparing" && (
        <Button variant="primary" size="lg" className="mt-4 w-full" loading={pending} onClick={() => onReady(order)} icon={<CheckCircle2 className="size-5" />}>
          {pending ? "Marking ready…" : "Mark as Ready"}
        </Button>
      )}
      {order.status === "ready" && (
        <div className="mt-4 flex items-center gap-3">
          <p className="flex-1 text-sm text-ready-fg">
            <span className="font-semibold">Ready at {clock(order.readyAt)}</span>
            <span className="text-muted"> · {order.notifyOutcome === "delivered" ? "customer notified" : "waiting for pickup"}</span>
          </p>
          <Button size="md" loading={pending} onClick={() => onComplete(order)} icon={<CheckCheck className="size-4" />}>
            Mark collected
          </Button>
        </div>
      )}
      {order.status === "cancelled" && <p className="mt-3 text-sm text-muted">Cancelled at {clock(order.cancelledAt)}. The customer link now shows a cancelled message.</p>}
    </article>
  );
}
