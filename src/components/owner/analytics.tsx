"use client";

import { useState } from "react";
import { useAnalytics } from "@/lib/queries";
import { ChartCard, Tabs } from "@/components/ui/data";
import { DonutChart, TrendChart } from "@/components/ui/charts";
import { PageHeader } from "@/components/shell/app-shell";
import { useBranch } from "@/components/shell/contexts";

const OUTCOME_COLOR: Record<string, string> = {
  delivered: "var(--ready)",
  failed: "var(--error)",
  expired: "var(--chart-3)",
  not_enabled: "var(--chart-5)",
  denied: "var(--chart-2)",
};

export function OwnerAnalytics() {
  const { selected, current } = useBranch();
  const [days, setDays] = useState<"7" | "14">("14");
  const q = useAnalytics(selected, Number(days));
  const d = q.data;
  const err = q.isError;
  const retry = () => void q.refetch();
  const target = d?.daily.map((x) => ({ ...x, target: 6.5 })) ?? [];

  return (
    <div>
      <PageHeader
        title="Analytics"
        description={`${selected === "all" ? "All branches" : current?.name} · last ${days} days`}
        actions={<Tabs label="Date range" value={days} onChange={setDays} tabs={[{ id: "7", label: "7 days" }, { id: "14", label: "14 days" }]} />}
      />
      <div className="grid gap-4 lg:grid-cols-2">
        <ChartCard title="Daily order volume" description="Orders created per day" loading={q.isLoading} error={err} onRetry={retry}>
          <TrendChart kind="bar" label="Daily order volume" data={d?.daily ?? []} xKey="label" series={[{ key: "orders", label: "Orders" }]} />
        </ChartCard>
        <ChartCard title="Orders by branch" description="Total orders in range" loading={q.isLoading} error={err} onRetry={retry}>
          <TrendChart kind="bar" label="Orders by branch" data={d?.byBranch ?? []} xKey="name" series={[{ key: "orders", label: "Orders", color: "var(--chart-2)" }]} />
        </ChartCard>
        <ChartCard title="Average preparation time" description="Minutes from order created to Ready · dashed target 6.5 min" loading={q.isLoading} error={err} onRetry={retry}>
          <TrendChart kind="line" label="Average preparation time in minutes" unit=" min" data={target} xKey="label" series={[{ key: "avgPrepMin", label: "Avg prep (min)", color: "var(--chart-3)" }, { key: "target", label: "Target", color: "var(--chart-5)" }]} />
        </ChartCard>
        <ChartCard title="Ready percentage" description="Share of orders that reached Ready (not cancelled)" loading={q.isLoading} error={err} onRetry={retry}>
          <TrendChart kind="line" label="Ready percentage per day" unit="%" yDomain={[80, 100]} data={d?.daily ?? []} xKey="label" series={[{ key: "readyPct", label: "Ready %", color: "var(--ready)" }]} />
        </ChartCard>
        <ChartCard title="Peak hours" description="Orders by hour of day (Cairo time)" loading={q.isLoading} error={err} onRetry={retry}>
          <TrendChart kind="bar" label="Orders by hour" data={d?.peakHours ?? []} xKey="label" series={[{ key: "orders", label: "Orders", color: "var(--chart-4)" }]} />
        </ChartCard>
        <ChartCard title="Notification delivery outcomes" description="What happened when orders became ready" loading={q.isLoading} error={err} onRetry={retry}>
          <DonutChart label="Notification outcomes" data={(d?.notifications ?? []).filter((n) => n.count > 0).map((n) => ({ name: n.label, value: n.count, color: OUTCOME_COLOR[n.outcome] }))} />
        </ChartCard>
      </div>
    </div>
  );
}
