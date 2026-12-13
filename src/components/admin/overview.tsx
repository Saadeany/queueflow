"use client";

import Link from "next/link";
import { Building2, CreditCard, KeyRound, Mail, MonitorSmartphone, PauseCircle, Store, Users2 } from "lucide-react";
import { growth, usePlatform, useSimulatedLoad } from "@/lib/mock/platform";
import { dateTime } from "@/lib/format";
import { Card, ChartCard, MetricCard, StatusBadge } from "@/components/ui/data";
import { TrendChart } from "@/components/ui/charts";
import { PageHeader } from "@/components/shell/app-shell";

export function AdminOverview() {
  const p = usePlatform();
  const loading = useSimulatedLoad();
  const active = p.tenants.filter((t) => t.status === "active").length;
  const paid = p.payments.filter((x) => x.status === "paid");
  const revenue = paid.reduce((a, b) => a + b.amount, 0);
  const chartData = growth.months.map((m, i) => ({ month: m, tenants: growth.tenants[i], active: growth.active[i], revenue: growth.revenue[i] }));
  const pendingInv = p.invitations.filter((i) => i.status === "pending").length;

  return (
    <div>
      <PageHeader title="Platform overview" description="Health of the QueueFlow platform across all tenants." />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <MetricCard loading={loading} icon={Building2} label="Total tenants" value={p.tenants.length} />
        <MetricCard loading={loading} icon={Users2} tone="success" label="Active tenants" value={active} />
        <MetricCard loading={loading} icon={PauseCircle} tone="danger" label="Suspended tenants" value={p.tenants.length - active} />
        <MetricCard loading={loading} icon={Store} label="Total branches" value={p.tenants.reduce((a, t) => a + t.branches, 0)} />
        <MetricCard loading={loading} icon={KeyRound} label="Active licenses" value={p.licenses.filter((l) => l.status === "active").length} hint="Lifetime model" />
        <MetricCard loading={loading} icon={Mail} tone="warning" label="Pending invitations" value={pendingInv} />
        <MetricCard loading={loading} icon={MonitorSmartphone} label="Registered displays" value={p.tenants.reduce((a, t) => a + t.displays, 0)} />
        <MetricCard loading={loading} icon={CreditCard} label="Revenue collected" value={`$${revenue.toLocaleString()}`} hint={`${paid.length} paid · ${p.payments.filter((x) => x.status === "failed" || x.status === "flagged").length} need attention`} />
      </div>
      <div className="mt-6 grid gap-4 xl:grid-cols-5">
        <ChartCard className="xl:col-span-3" title="Tenant growth" description="Total vs. active tenants, last 12 months" loading={loading}>
          <TrendChart label="Tenant growth" data={chartData} xKey="month" series={[{ key: "tenants", label: "Total tenants" }, { key: "active", label: "Active", color: "var(--chart-2)" }]} kind="line" />
        </ChartCard>
        <ChartCard className="xl:col-span-2" title="Revenue" description="License payments per month (USD)" loading={loading}>
          <TrendChart label="Monthly revenue" data={chartData} xKey="month" kind="bar" unit="" series={[{ key: "revenue", label: "Revenue ($)", color: "var(--chart-4)" }]} />
        </ChartCard>
      </div>
      <Card className="mt-6 p-5">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-base font-semibold text-fg">Recent activity</h2>
          <Link href="/admin/audit-logs" className="text-sm font-medium text-primary-text hover:underline">View audit logs</Link>
        </div>
        <ul className="divide-y divide-line">
          {p.audit.slice(0, 6).map((a) => (
            <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
              <p className="text-fg"><span className="font-medium">{a.actor}</span> <code className="rounded bg-neutral-soft px-1.5 py-0.5 font-mono text-xs">{a.action}</code> <span className="text-muted">{a.resource}</span></p>
              <div className="flex items-center gap-3"><StatusBadge status={a.result === "denied" ? "denied_access" : a.result} label={a.result[0].toUpperCase() + a.result.slice(1)} /><span className="text-xs text-muted">{dateTime(a.at)}</span></div>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
