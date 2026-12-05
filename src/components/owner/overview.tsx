"use client";

import Link from "next/link";
import { AlertTriangle, BarChart3, ChefHat, CheckCircle2, Clock, Info, MonitorSmartphone, Percent, Receipt, Store, Users, ShieldCheck } from "lucide-react";
import { useActivity, useAnalytics, useNow } from "@/lib/queries";
import { clock, duration, relative } from "@/lib/format";
import { cn } from "@/lib/cn";
import { Card, ChartCard, MetricCard } from "@/components/ui/data";
import { TrendChart } from "@/components/ui/charts";
import { EmptyState, ErrorState, LoadingSkeleton } from "@/components/ui/feedback";
import { PageHeader } from "@/components/shell/app-shell";
import { useBranch } from "@/components/shell/contexts";

export function OwnerOverview() {
  const { selected, current } = useBranch();
  const q = useAnalytics(selected, 14);
  const activity = useActivity(selected, 8);
  const now = useNow(15_000);
  const d = q.data;
  const loading = q.isLoading;

  return (
    <div>
      <PageHeader title="Overview" description={selected === "all" ? "All branches · live snapshot and the last 14 days." : `${current?.name ?? "Branch"} · live snapshot and the last 14 days.`} />
      {q.isError ? (
        <Card><ErrorState onRetry={() => q.refetch()} retrying={q.isFetching} /></Card>
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <MetricCard loading={loading} icon={Receipt} label="Orders today" value={d?.summary.ordersToday} />
            <MetricCard loading={loading} icon={ChefHat} tone="warning" label="Preparing now" value={d?.summary.preparing} />
            <MetricCard loading={loading} icon={CheckCircle2} tone="success" label="Ready for pickup" value={d?.summary.ready} />
            <MetricCard loading={loading} icon={Clock} label="Avg. preparation time" value={d ? duration(d.summary.avgPrepSeconds) : ""} hint="Last 14 days" />
            <MetricCard loading={loading} icon={Percent} label="Ready percentage" value={d ? `${d.summary.readyPct}%` : ""} hint="Orders that reached Ready" />
            <MetricCard loading={loading} icon={Store} label="Branches" value={d?.counts.branches} hint={d ? `${d.counts.activeBranches} active` : undefined} />
            <MetricCard loading={loading} icon={Users} label="Team members" value={d?.counts.team} hint={d?.counts.pendingInvites ? `${d.counts.pendingInvites} invited` : undefined} />
            <MetricCard loading={loading} icon={MonitorSmartphone} label="Registered displays" value={d?.counts.displays} hint={d ? `${d.counts.displaysOnline} online now` : undefined} />
          </div>

          <div className="grid gap-4 xl:grid-cols-5">
            <ChartCard className="xl:col-span-3" title="Orders over time" description="Daily orders, last 14 days" loading={loading}>
              <TrendChart label="Orders per day" data={d?.daily ?? []} xKey="label" series={[{ key: "orders", label: "Orders" }]} />
            </ChartCard>
            <ChartCard className="xl:col-span-2" title="Branch comparison" description="Orders in the last 14 days" loading={loading}>
              <TrendChart label="Orders per branch" kind="bar" data={d?.byBranch ?? []} xKey="name" series={[{ key: "orders", label: "Orders" }]} />
            </ChartCard>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card className="p-5">
              <h2 className="text-base font-semibold text-fg">Operational alerts</h2>
              {loading ? (
                <LoadingSkeleton rows={2} className="mt-4" />
              ) : d && d.alerts.length > 0 ? (
                <ul className="mt-3 divide-y divide-line">
                  {d.alerts.map((a) => {
                    const Icon = a.tone === "info" ? Info : AlertTriangle;
                    const body = (
                      <div className="flex gap-3 py-3">
                        <Icon className={cn("mt-0.5 size-5 shrink-0", a.tone === "info" ? "text-primary" : "text-preparing")} aria-hidden="true" />
                        <div>
                          <p className="text-sm font-medium text-fg">{a.title}</p>
                          <p className="text-sm text-muted">{a.detail}</p>
                        </div>
                      </div>
                    );
                    return <li key={a.id}>{a.href ? <Link href={a.href} className="block rounded-lg hover:bg-neutral-soft">{body}</Link> : body}</li>;
                  })}
                </ul>
              ) : (
                <EmptyState icon={ShieldCheck} title="All systems normal" description="No alerts for the selected branches." />
              )}
            </Card>
            <Card className="p-5">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-semibold text-fg">Recent activity</h2>
                <Link href="/app/orders" className="text-sm font-medium text-primary-text hover:underline">All orders</Link>
              </div>
              {activity.isLoading ? (
                <LoadingSkeleton rows={3} className="mt-4" />
              ) : (activity.data?.activity.length ?? 0) === 0 ? (
                <EmptyState icon={BarChart3} title="No activity yet" description="Order events will appear here." />
              ) : (
                <ol className="mt-3 divide-y divide-line">
                  {activity.data!.activity.map((a) => (
                    <li key={a.id} className="flex items-start justify-between gap-3 py-2.5 text-sm">
                      <div>
                        <p className="text-fg">{a.message}</p>
                        <p className="text-xs text-muted">{a.branchName}</p>
                      </div>
                      <p className="shrink-0 text-xs text-muted tabular-nums" title={clock(a.createdAt)}>{relative(a.createdAt, now)}</p>
                    </li>
                  ))}
                </ol>
              )}
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}
