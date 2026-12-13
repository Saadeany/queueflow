"use client";

import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Ban, CheckCircle2, ChefHat, Clock3, LinkIcon, PartyPopper, WifiOff, type LucideIcon } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import type { TrackDTO } from "@/lib/types";
import { useOnline } from "@/lib/queries";
import { cn } from "@/lib/cn";
import { relative } from "@/lib/format";
import { BrandMonogram } from "@/components/brand/logo";
import { OrderTimeline } from "@/components/orders/order-timeline";
import { ThemeSwitcher } from "@/components/shell/controls";
import { Card, StatusBadge } from "@/components/ui/data";
import { ErrorState, NotificationBanner, Skeleton } from "@/components/ui/feedback";
import { NotificationControls } from "./notification-controls";

export function TrackingView({ token }: { token: string }) {
  const online = useOnline();
  const q = useQuery({
    queryKey: ["track", token],
    queryFn: () => api<TrackDTO>(`/api/track/${token}`),
    refetchInterval: (query) => (query.state.data && ["completed", "cancelled", "expired"].includes(query.state.data.state) ? false : 3000),
    retry: (n, e) => !(e instanceof ApiError && e.status === 404) && n < 3,
  });
  const data = q.data;
  const prev = useRef<string | null>(null);

  // React to the READY transition while the page is open (push covers the closed-tab case).
  useEffect(() => {
    if (!data) return;
    if (prev.current === "preparing" && data.state === "ready") {
      if (data.vibrate) navigator.vibrate?.([200, 100, 200, 100, 400]);
      if (typeof Notification !== "undefined" && Notification.permission === "granted" && "serviceWorker" in navigator) {
        void navigator.serviceWorker.getRegistration().then((r) =>
          r?.showNotification("Your order is ready!", { body: `Order ${data.posNumber} is ready for pickup at ${data.branchName}.`, tag: `order-${data.posNumber}`, icon: "/icon.svg" }),
        );
      }
    }
    prev.current = data.state;
    document.title = data.state === "ready" ? `✅ ${data.posNumber} is ready · ${data.businessName}` : `${data.posNumber} · ${data.businessName}`;
  }, [data]);

  const notFound = q.error instanceof ApiError && q.error.status === 404;

  return (
    <div className="min-h-dvh bg-bg">
      <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-4 pb-8 pt-4">
        <header className="mb-5 flex items-center gap-3">
          {data ? <BrandMonogram name={data.businessName} color={data.brandColor} /> : <Skeleton className="size-10 rounded-xl" />}
          <div className="min-w-0 flex-1 leading-tight">
            {data ? (
              <>
                <p className="truncate text-[15px] font-semibold text-fg">{data.businessName}</p>
                <p className="truncate text-sm text-muted">{data.branchName}</p>
              </>
            ) : (
              <Skeleton className="h-4 w-32" />
            )}
          </div>
          <ThemeSwitcher />
        </header>

        <main id="main" className="flex-1 space-y-4" aria-live="polite">
          {!online && data && (
            <NotificationBanner tone="warning" icon={WifiOff} title="You're offline">
              Showing the last status we received{q.dataUpdatedAt ? ` (${relative(new Date(q.dataUpdatedAt).toISOString())})` : ""}. We&apos;ll update when you&apos;re back online.
            </NotificationBanner>
          )}

          {q.isLoading && (
            <>
              <Skeleton className="h-56 w-full rounded-2xl" />
              <Skeleton className="h-48 w-full rounded-2xl" />
            </>
          )}

          {notFound && (
            <Message icon={LinkIcon} tone="neutral" title="This tracking link isn't valid" body="Check that you scanned the whole QR code, or ask the cashier to show it again. We can't look up orders without a valid link." />
          )}

          {q.isError && !notFound && !data && (
            <Card><ErrorState offline={!online} title={online ? "We couldn't load your order" : "No internet connection"} description="Check your connection and try again. Your order isn't affected." onRetry={() => q.refetch()} retrying={q.isFetching} /></Card>
          )}

          {data?.state === "expired" && (
            <Message icon={Clock3} tone="warning" title="This tracking session has expired" body={`Tracking links stop working after a while. If you're still waiting, please ask a team member at ${data.branchName}.`} order={data.posNumber} />
          )}
          {data?.state === "cancelled" && (
            <Message icon={Ban} tone="danger" title="This order was cancelled" body={`If you didn't expect this, please speak to a team member at ${data.branchName}.`} order={data.posNumber} />
          )}
          {data?.state === "completed" && (
            <Message icon={PartyPopper} tone="success" title="Order collected — enjoy!" body={`Thanks for visiting ${data.businessName}. This tracking link has finished.`} order={data.posNumber} />
          )}

          {data?.state === "preparing" && (
            <>
              <Card className="p-6 text-center">
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">Order number</p>
                <p className="mt-1 text-5xl font-bold tracking-tight text-fg tabular-nums">{data.posNumber}</p>
                <div className="mt-3 flex justify-center"><StatusBadge status="preparing" className="px-3.5 py-1.5 text-sm" /></div>
                <div className="mx-auto mt-5 flex size-14 items-center justify-center rounded-full bg-preparing-soft text-preparing-fg"><ChefHat className="qf-pulse size-7" aria-hidden="true" /></div>
                <h1 className="mt-4 text-xl font-semibold text-fg">Your order is being prepared.</h1>
                <p className="mt-1 text-[15px] text-muted">We&apos;ll let you know when it&apos;s ready.</p>
              </Card>
              <Card className="p-6"><h2 className="sr-only">Progress</h2><OrderTimeline status="preparing" createdAt={data.createdAt} readyAt={null} /></Card>
              <NotificationControls token={token} />
            </>
          )}

          {data?.state === "ready" && (
            <>
              <Card className="qf-pop overflow-hidden border-ready/40">
                <div className="bg-ready-soft px-6 py-7 text-center">
                  <span className="mx-auto flex size-16 items-center justify-center rounded-full bg-ready text-white [[data-theme=dark]_&]:text-[#052e16]"><CheckCircle2 className="size-9" aria-hidden="true" /></span>
                  <h1 className="mt-4 text-2xl font-bold text-ready-fg">Your order is ready!</h1>
                  <p className="mt-1 text-[15px] text-fg">Please collect your order from the pickup counter.</p>
                </div>
                <div className="p-6 text-center">
                  <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">Order number</p>
                  <p className="mt-1 text-6xl font-bold tracking-tight text-fg tabular-nums">{data.posNumber}</p>
                  <div className="mt-3 flex justify-center"><StatusBadge status="ready" className="px-3.5 py-1.5 text-sm" /></div>
                </div>
              </Card>
              <Card className="p-6"><h2 className="sr-only">Progress</h2><OrderTimeline status="ready" createdAt={data.createdAt} readyAt={data.readyAt} /></Card>
            </>
          )}

          {data && (data.state === "preparing" || data.state === "ready") && (
            <Card className="p-5">
              <h2 className="text-sm font-semibold text-fg">Pickup instructions</h2>
              <p className="mt-1 text-sm text-muted">{data.pickupInstructions}</p>
              <p className={cn("mt-3 text-xs text-muted")}>{data.branchName} · Updates automatically</p>
            </Card>
          )}
        </main>

        <footer className="mt-8 text-center text-xs text-muted">
          {data ? <p>{data.tagline}</p> : null}
          <p className="mt-1">Powered by QueueFlow · No account needed</p>
        </footer>
      </div>
    </div>
  );
}

function Message({ icon: Icon, tone, title, body, order }: { icon: LucideIcon; tone: "neutral" | "warning" | "danger" | "success"; title: string; body: string; order?: string }) {
  const cls = { neutral: "bg-neutral-soft text-muted", warning: "bg-preparing-soft text-preparing-fg", danger: "bg-error-soft text-error-fg", success: "bg-ready-soft text-ready-fg" }[tone];
  return (
    <Card className="p-8 text-center">
      <span className={cn("mx-auto flex size-14 items-center justify-center rounded-full", cls)}><Icon className="size-7" aria-hidden="true" /></span>
      {order && <p className="mt-4 text-3xl font-bold text-fg tabular-nums">{order}</p>}
      <h1 className="mt-3 text-xl font-semibold text-fg">{title}</h1>
      <p className="mx-auto mt-2 max-w-xs text-[15px] text-muted">{body}</p>
    </Card>
  );
}
