"use client";

import { growth, usePlatform, useSimulatedLoad } from "@/lib/mock/platform";
import { ChartCard } from "@/components/ui/data";
import { DonutChart, TrendChart } from "@/components/ui/charts";
import { PageHeader } from "@/components/shell/app-shell";

export function AdminAnalytics() {
  const p = usePlatform();
  const loading = useSimulatedLoad();
  const data = growth.months.map((m, i) => ({ month: m, tenants: growth.tenants[i], active: growth.active[i], branches: growth.branches[i], orders: growth.orders[i], displays: Math.round(growth.branches[i] * 1.1) }));
  const lic = [
    { name: "Active", value: p.licenses.filter((l) => l.status === "active").length, color: "var(--ready)" },
    { name: "Revoked", value: p.licenses.filter((l) => l.status === "revoked").length, color: "var(--error)" },
    { name: "Awaiting activation", value: p.invitations.filter((i) => i.status === "pending").length, color: "var(--chart-3)" },
  ];
  return (
    <div>
      <PageHeader title="Platform analytics" description="Growth and usage across all tenants · last 12 months." />
      <div className="grid gap-4 lg:grid-cols-2">
        <ChartCard title="Tenant growth" description="Cumulative tenants" loading={loading}><TrendChart label="Tenant growth" data={data} xKey="month" series={[{ key: "tenants", label: "Tenants" }]} /></ChartCard>
        <ChartCard title="Active tenant trend" description="Tenants that created orders in the month" loading={loading}><TrendChart label="Active tenants" kind="line" data={data} xKey="month" series={[{ key: "active", label: "Active tenants", color: "var(--chart-2)" }]} /></ChartCard>
        <ChartCard title="Branch growth" description="Total branches across tenants" loading={loading}><TrendChart label="Branch growth" kind="bar" data={data} xKey="month" series={[{ key: "branches", label: "Branches", color: "var(--chart-4)" }]} /></ChartCard>
        <ChartCard title="Order volume" description="Orders tracked per month" loading={loading}><TrendChart label="Order volume" data={data} xKey="month" series={[{ key: "orders", label: "Orders", color: "var(--chart-1)" }]} /></ChartCard>
        <ChartCard title="License statistics" description="Lifetime licenses by state" loading={loading}><DonutChart label="License statistics" data={lic} /></ChartCard>
        <ChartCard title="Platform usage" description="Registered displays and branches over time" loading={loading}><TrendChart label="Platform usage" kind="line" data={data} xKey="month" series={[{ key: "branches", label: "Branches", color: "var(--chart-4)" }, { key: "displays", label: "Displays", color: "var(--chart-3)" }]} /></ChartCard>
      </div>
    </div>
  );
}
