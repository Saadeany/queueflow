"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Activity, CheckCircle2, ClipboardList, MonitorOff, MonitorSmartphone, QrCode, RefreshCw } from "lucide-react";
import { ApiError, patch, post } from "@/lib/api";
import { useActivity, useNow, useOnline, useOrdersQuery } from "@/lib/queries";
import type { OrderDTO } from "@/lib/types";
import { clock, relative } from "@/lib/format";
import { cn } from "@/lib/cn";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/form";
import { Card, StatusBadge, Tabs } from "@/components/ui/data";
import { EmptyState, ErrorState, LoadingSkeleton, NotificationBanner, OfflineBanner, PermissionDenied, useToast } from "@/components/ui/feedback";
import { ConfirmationDialog, Modal } from "@/components/ui/overlay";
import { OrderCard } from "@/components/orders/order-card";
import { QRCodePanel } from "@/components/orders/qr-code-panel";
import { useBranch, useSession } from "@/components/shell/contexts";

const schema = z.object({
  posNumber: z
    .string()
    .trim()
    .min(1, "Enter the POS order number.")
    .max(20, "Order numbers can be up to 20 characters.")
    .regex(/^[A-Za-z0-9][A-Za-z0-9\-#_/ ]*$/, "Use letters, numbers and dashes only."),
});
type Values = z.infer<typeof schema>;
type Filter = "all" | "preparing" | "ready" | "cancelled";

export function WorkDashboard() {
  const user = useSession();
  const { current, branches, loading, error, refetch, selected } = useBranch();
  const qc = useQueryClient();
  const toast = useToast();
  const now = useNow(1000);
  const online = useOnline();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const inflight = useRef(new Set<string>());
  const [pending, setPending] = useState<Set<string>>(new Set());
  const [filter, setFilter] = useState<Filter>("all");
  const [highlight, setHighlight] = useState<number | null>(null);
  const [formError, setFormError] = useState<{ message: string; code: string; existingId?: number; network?: boolean } | null>(null);
  const [lastCreated, setLastCreated] = useState<OrderDTO | null>(null);
  const [lastValue, setLastValue] = useState("");
  const [qrOrder, setQrOrder] = useState<OrderDTO | null>(null);
  const [cancelOrder, setCancelOrder] = useState<OrderDTO | null>(null);

  const branchId = typeof selected === "number" ? selected : undefined;
  const ordersQ = useOrdersQuery({ branchId: branchId ? String(branchId) : undefined, status: "preparing,ready,cancelled", limit: "100" }, 3000);
  const activityQ = useActivity(branchId ?? "all", 8);

  const { register, handleSubmit, reset, setFocus, formState: { errors, isSubmitting } } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { posNumber: "" } });
  const { ref: regRef, ...regRest } = register("posNumber");

  useEffect(() => {
    if (!highlight) return;
    const t = setTimeout(() => setHighlight(null), 4500);
    return () => clearTimeout(t);
  }, [highlight]);

  const orders = useMemo(() => (ordersQ.data?.orders ?? []).filter((o) => !branchId || o.branchId === branchId), [ordersQ.data, branchId]);
  const counts = useMemo(
    () => ({
      preparing: orders.filter((o) => o.status === "preparing").length,
      ready: orders.filter((o) => o.status === "ready").length,
      cancelled: orders.filter((o) => o.status === "cancelled").length,
    }),
    [orders],
  );
  const visible = useMemo(() => {
    const rank = { preparing: 0, ready: 1, cancelled: 2, completed: 3 } as const;
    return orders
      .filter((o) => (filter === "all" ? o.status !== "cancelled" : o.status === filter))
      .sort((a, b) => rank[a.status] - rank[b.status] || (a.status === "preparing" ? a.createdAt.localeCompare(b.createdAt) : b.createdAt.localeCompare(a.createdAt)));
  }, [orders, filter]);

  const refreshAll = () => {
    void qc.invalidateQueries({ queryKey: ["orders"] });
    void qc.invalidateQueries({ queryKey: ["activity"] });
    void qc.invalidateQueries({ queryKey: ["branches"] });
  };

  const create = async (posNumber: string) => {
    if (!branchId) return;
    setFormError(null);
    setLastValue(posNumber);
    try {
      const r = await post<{ order: OrderDTO }>("/api/orders", { branchId, posNumber });
      setLastCreated(r.order);
      setHighlight(r.order.id);
      setFilter("all");
      reset({ posNumber: "" });
      refreshAll();
      toast({ tone: "success", title: `Order ${r.order.posNumber} created`, description: "Tracking link is ready and the display has been updated." });
      setTimeout(() => setFocus("posNumber"), 50);
    } catch (e) {
      if (e instanceof ApiError) {
        setFormError({ message: e.message, code: e.code, existingId: e.extra?.existingId as number | undefined, network: e.isNetwork });
        if (e.code === "BRANCH_FORBIDDEN" || e.code === "FORBIDDEN") refetch();
      } else setFormError({ message: "Unexpected error. Try again.", code: "UNKNOWN" });
    }
  };

  const act = async (o: OrderDTO, action: "ready" | "complete" | "cancel") => {
    const key = `${o.id}`;
    if (inflight.current.has(key)) return; // double-click protection
    inflight.current.add(key);
    setPending(new Set(inflight.current));
    try {
      await patch(`/api/orders/${o.id}`, { action });
      if (action === "ready") toast({ tone: "success", title: `${o.posNumber} marked as ready`, description: o.subscribers > 0 ? "Customer page updated. Sending their notification now." : "Customer page updated. They didn't enable notifications." });
      if (action === "complete") toast({ tone: "success", title: `${o.posNumber} marked as collected` });
      if (action === "cancel") toast({ tone: "info", title: `${o.posNumber} cancelled`, description: "The customer link now shows a cancelled message." });
    } catch (e) {
      const err = e as ApiError;
      if (err instanceof ApiError && err.status === 409) toast({ tone: "warning", title: err.message, description: "The list has been refreshed with the latest status." });
      else if (err instanceof ApiError && err.isNetwork) toast({ tone: "error", title: `${o.posNumber} was not updated`, description: "No connection. Check your network, then press the button again." });
      else toast({ tone: "error", title: `Couldn't update ${o.posNumber}`, description: err instanceof ApiError ? err.message : "Try again." });
      throw e;
    } finally {
      inflight.current.delete(key);
      setPending(new Set(inflight.current));
      refreshAll();
    }
  };
  const safeAct = (o: OrderDTO, a: "ready" | "complete" | "cancel") => act(o, a).catch(() => {});

  /* ---------- guard states ---------- */
  if (error) return <ErrorState title="Couldn't load your workspace" onRetry={refetch} offline={!online} />;
  if (loading) return <LoadingSkeleton rows={3} />;
  if (!branches.length) {
    return <PermissionDenied title="No branch access yet" description="You haven't been assigned to an active branch. Ask your manager or business owner to give you access." />;
  }
  if (ordersQ.error instanceof ApiError && ordersQ.error.status === 403) {
    return <PermissionDenied title="You can't view this branch" description="Your access to this branch was removed. Choose another branch or ask your manager." />;
  }

  const displaysTotal = current?.displaysTotal ?? 0;
  const displaysOnline = current?.displaysOnline ?? 0;
  const tabs = [
    { id: "all" as const, label: "All", count: counts.preparing + counts.ready },
    { id: "preparing" as const, label: "Preparing", count: counts.preparing },
    { id: "ready" as const, label: "Ready", count: counts.ready },
    { id: "cancelled" as const, label: "Cancelled", count: counts.cancelled },
  ];

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_21rem]">
      <div className="min-w-0 space-y-5">
        {!online && <OfflineBanner />}

        {/* Create order */}
        <Card className="p-4 sm:p-6">
          <form
            noValidate
            onSubmit={handleSubmit((v) => create(v.posNumber.trim().toUpperCase()))}
            aria-label="Create order"
          >
            <div className="flex items-baseline justify-between gap-3">
              <h1 className="text-lg font-semibold text-fg">New order</h1>
              <p className="text-sm text-muted">{current?.name}</p>
            </div>
            <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-start">
              <div className="flex-1">
                <Input
                  label="POS Order Number"
                  placeholder="Enter order number"
                  autoComplete="off"
                  autoCapitalize="characters"
                  enterKeyHint="go"
                  autoFocus
                  error={errors.posNumber?.message}
                  className="min-h-14 text-xl font-semibold tracking-wide sm:text-2xl"
                  {...regRest}
                  ref={(el) => {
                    regRef(el);
                    inputRef.current = el;
                  }}
                  onChange={(e) => {
                    setFormError(null);
                    void regRest.onChange(e);
                  }}
                />
              </div>
              <Button type="submit" variant="primary" size="lg" className="w-full sm:mt-[1.625rem] sm:w-auto" loading={isSubmitting} icon={<QrCode className="size-5" />} disabled={!online}>
                {isSubmitting ? "Creating…" : "Create Order & Show QR"}
              </Button>
            </div>

            {formError && (
              <div className="mt-3">
                <NotificationBanner
                  tone={formError.code === "DUPLICATE_ACTIVE" ? "warning" : "error"}
                  title={formError.network ? "No connection" : formError.code === "DUPLICATE_ACTIVE" ? "Already in the queue" : "Order not created"}
                  action={
                    formError.network ? (
                      <Button size="sm" icon={<RefreshCw className="size-4" />} onClick={() => create(lastValue)}>Retry</Button>
                    ) : formError.code === "DUPLICATE_ACTIVE" && formError.existingId ? (
                      <Button size="sm" onClick={() => { setFilter("all"); setHighlight(formError.existingId!); document.getElementById(`order-${formError.existingId}`)?.scrollIntoView({ behavior: "smooth", block: "center" }); }}>Show order</Button>
                    ) : undefined
                  }
                >
                  {formError.message}
                  {formError.network && " Nothing was created. Retry when you're back online."}
                </NotificationBanner>
              </div>
            )}

            {lastCreated && !formError && (
              <div className="mt-3 qf-fade">
                {displaysOnline > 0 ? (
                  <NotificationBanner tone="success" title={`${lastCreated.posNumber} is now on the display`}>
                    QR code showing on {displaysOnline} display{displaysOnline > 1 ? "s" : ""} at {lastCreated.branchName}. Customer can scan now.
                  </NotificationBanner>
                ) : (
                  <NotificationBanner
                    tone="warning"
                    icon={MonitorOff}
                    title={`${lastCreated.posNumber} created — no display is connected`}
                    action={<Button size="sm" variant="primary" icon={<QrCode className="size-4" />} onClick={() => setQrOrder(lastCreated)}>Show QR here</Button>}
                  >
                    Customers can&apos;t scan from a display right now. Show the QR on this device instead.
                  </NotificationBanner>
                )}
              </div>
            )}
          </form>
        </Card>

        {/* Display warning */}
        {current && displaysOnline === 0 && !lastCreated && (
          <NotificationBanner tone="warning" icon={MonitorOff} title={displaysTotal ? "Display disconnected" : "No display registered"}>
            {displaysTotal
              ? `No display is online at ${current.name}. You can still create orders and show the QR on this device.`
              : `${current.name} has no registered display. Ask the owner to register one under Displays.`}
          </NotificationBanner>
        )}

        {/* Orders */}
        <section aria-labelledby="active-h">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 id="active-h" className="text-lg font-semibold text-fg">Active orders</h2>
            <Tabs tabs={tabs} value={filter} onChange={setFilter} label="Filter orders" />
          </div>
          {ordersQ.isLoading ? (
            <LoadingSkeleton rows={3} />
          ) : ordersQ.isError && !ordersQ.data ? (
            <Card><ErrorState onRetry={() => ordersQ.refetch()} retrying={ordersQ.isFetching} offline={!online} /></Card>
          ) : visible.length === 0 ? (
            <Card>
              <EmptyState
                icon={ClipboardList}
                title={filter === "all" ? "No active orders" : `No ${filter} orders`}
                description={filter === "all" ? "Enter a POS order number above to start tracking an order." : filter === "cancelled" ? "Cancelled orders from the last 24 hours show up here." : "Orders will appear here as they change status."}
                action={filter !== "all" ? <Button onClick={() => setFilter("all")}>Show all orders</Button> : <Button variant="primary" onClick={() => inputRef.current?.focus()}>Enter an order number</Button>}
              />
            </Card>
          ) : (
            <ul className="grid gap-3 md:grid-cols-2">
              {visible.map((o) => (
                <li key={o.id} id={`order-${o.id}`} className="qf-fade">
                  <OrderCard
                    order={o}
                    now={now}
                    pending={pending.has(String(o.id))}
                    highlight={highlight === o.id}
                    canCancel={user.canCancel}
                    onReady={(x) => safeAct(x, "ready")}
                    onComplete={(x) => safeAct(x, "complete")}
                    onCancel={setCancelOrder}
                    onShowQr={setQrOrder}
                  />
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Side panel */}
      <aside aria-label="Branch status" className="space-y-4">
        <div className="grid grid-cols-3 gap-3 lg:grid-cols-1">
          <Stat label="Active orders" value={counts.preparing + counts.ready} />
          <Stat label="Ready for pickup" value={counts.ready} tone="ready" />
          <Card as="div" className="p-4">
            <p className="text-xs text-muted sm:text-sm">Display</p>
            <div className="mt-2 flex items-center gap-2">
              <MonitorSmartphone className="size-5 shrink-0 text-muted" aria-hidden="true" />
              <StatusBadge status={displaysOnline > 0 ? "online" : displaysTotal ? "offline" : "never"} label={displaysTotal ? `${displaysOnline}/${displaysTotal} online` : "None"} />
            </div>
          </Card>
        </div>
        <Card className="p-4">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-fg"><Activity className="size-4 text-muted" aria-hidden="true" /> Recent activity</h2>
          {activityQ.isLoading ? (
            <LoadingSkeleton rows={3} className="mt-3" />
          ) : (activityQ.data?.activity.length ?? 0) === 0 ? (
            <p className="mt-3 text-sm text-muted">Nothing yet today.</p>
          ) : (
            <ol className="mt-3 space-y-3">
              {activityQ.data!.activity.map((a) => (
                <li key={a.id} className="flex gap-3 text-sm">
                  <span className={cn("mt-1.5 size-2 shrink-0 rounded-full", a.type === "ready" ? "bg-ready" : a.type === "cancelled" ? "bg-error" : a.type === "created" ? "bg-preparing" : "bg-muted")} aria-hidden="true" />
                  <div className="min-w-0">
                    <p className="text-fg">{a.message}</p>
                    <p className="text-xs text-muted">{clock(a.createdAt)} · {relative(a.createdAt, now)}</p>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </Card>
      </aside>

      <Modal open={!!qrOrder} onClose={() => setQrOrder(null)} title={`Order ${qrOrder?.posNumber ?? ""}`} description="Customers scan this with their phone camera to follow their order." size="sm">
        {qrOrder && (
          <div className="space-y-4 text-center">
            <QRCodePanel value={`${window.location.origin}/track/${qrOrder.trackToken}`} label={`QR code for order ${qrOrder.posNumber}`} className="mx-auto max-w-72" />
            <p className="text-3xl font-bold tracking-tight text-fg tabular-nums">{qrOrder.posNumber}</p>
            <p className="text-sm text-muted">Scan to follow your order.</p>
          </div>
        )}
      </Modal>

      <ConfirmationDialog
        open={!!cancelOrder}
        onClose={() => setCancelOrder(null)}
        title={`Cancel order ${cancelOrder?.posNumber ?? ""}?`}
        description="The customer's tracking page will show that the order was cancelled. This can't be undone."
        confirmLabel="Cancel order"
        onConfirm={() => cancelOrder && act(cancelOrder, "cancel")}
      />
    </div>
  );
}

function Stat({ label, value, tone }: { label: string; value: number; tone?: "ready" }) {
  return (
    <Card as="div" className="p-4">
      <p className="text-xs text-muted sm:text-sm">{label}</p>
      <p className={cn("mt-1 flex items-center gap-2 text-3xl font-semibold tabular-nums", tone === "ready" ? "text-ready-fg" : "text-fg")}>
        {value}
        {tone === "ready" && value > 0 && <CheckCircle2 className="size-5" aria-hidden="true" />}
      </p>
    </Card>
  );
}
