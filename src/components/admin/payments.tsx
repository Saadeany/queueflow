"use client";

import { useState } from "react";
import { CheckCheck, CreditCard, Flag, MoreHorizontal } from "lucide-react";
import { platform, usePlatform, useSimulatedLoad, type MockPayment } from "@/lib/mock/platform";
import { dateTime } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { SearchInput, Select } from "@/components/ui/form";
import { Card, DataTable, MetricCard, StatusBadge, type Column } from "@/components/ui/data";
import { EmptyState, NotificationBanner, useToast } from "@/components/ui/feedback";
import { Dropdown } from "@/components/ui/overlay";
import { PageHeader } from "@/components/shell/app-shell";

export function AdminPayments() {
  const p = usePlatform();
  const loading = useSimulatedLoad();
  const toast = useToast();
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const sum = (s: MockPayment["status"]) => p.payments.filter((x) => x.status === s).reduce((a, b) => a + b.amount, 0);
  const rows = p.payments.filter((x) => (!status || x.status === status) && (!q || `${x.id} ${x.tenant}`.toLowerCase().includes(q.toLowerCase())));
  const attention = p.payments.filter((x) => !x.reviewed || x.status === "failed" || x.status === "flagged").length;

  const columns: Column<MockPayment>[] = [
    { key: "id", header: "Transaction", cell: (x) => <span className="font-mono text-xs font-medium text-fg">{x.id}</span> },
    { key: "tenant", header: "Tenant", cell: (x) => x.tenant },
    { key: "amt", header: "Amount", cell: (x) => <span className="font-semibold tabular-nums text-fg">{x.amount.toLocaleString()}</span> },
    { key: "cur", header: "Currency", cell: (x) => x.currency, hideBelow: "md" },
    { key: "date", header: "Date", cell: (x) => <span className="text-muted">{dateTime(x.date)}</span>, hideBelow: "md" },
    { key: "method", header: "Method", cell: (x) => x.method, hideBelow: "lg" },
    { key: "status", header: "Status", cell: (x) => (<div className="flex flex-wrap items-center gap-1.5"><StatusBadge status={x.status} />{!x.reviewed && <span className="text-xs text-muted">Unreviewed</span>}</div>) },
    {
      key: "a", header: <span className="sr-only">Actions</span>, align: "right",
      cell: (x) => (
        <Dropdown
          ariaLabel={`Actions for ${x.id}`}
          triggerClassName="inline-flex size-10 items-center justify-center rounded-lg text-muted hover:bg-neutral-soft hover:text-fg"
          trigger={<MoreHorizontal className="size-5" />}
          items={[
            { label: "Mark as reviewed", icon: <CheckCheck />, disabled: x.reviewed && x.status !== "flagged", onSelect: () => { platform.reviewPayment(x); toast({ tone: "success", title: `${x.id} reviewed` }); } },
            { label: "Flag for follow-up", icon: <Flag />, disabled: x.status === "flagged", onSelect: () => { platform.flagPayment(x); toast({ tone: "info", title: `${x.id} flagged` }); } },
          ]}
        />
      ),
    },
  ];

  return (
    <div>
      <PageHeader title="Payments" description="License payments from every tenant. Provider-agnostic: transactions are shown with generic methods." />
      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <MetricCard loading={loading} label="Collected" value={`$${sum("paid").toLocaleString()}`} tone="success" icon={CreditCard} />
        <MetricCard loading={loading} label="Pending" value={`$${sum("pending").toLocaleString()}`} tone="warning" icon={CreditCard} />
        <MetricCard loading={loading} label="Failed / flagged" value={`$${(sum("failed") + sum("flagged")).toLocaleString()}`} tone="danger" icon={Flag} />
        <MetricCard loading={loading} label="Needs review" value={attention} icon={CheckCheck} />
      </div>
      {attention > 0 && !loading && <NotificationBanner className="mb-5" tone="warning" title={`${attention} payment${attention > 1 ? "s" : ""} need review`}>Filter by status, then use the row menu to mark reviewed or flag.</NotificationBanner>}
      <Card>
        <div className="grid gap-3 border-b border-line p-4 sm:grid-cols-[1fr_12rem]">
          <SearchInput value={q} onChange={setQ} placeholder="Search transaction or tenant" label="Search payments" />
          <Select aria-label="Payment status" label="" value={status} onChange={(e) => setStatus(e.target.value)} options={[{ value: "", label: "All statuses" }, ...["paid", "pending", "failed", "refunded", "flagged"].map((s) => ({ value: s, label: s[0].toUpperCase() + s.slice(1) }))]} />
        </div>
        <DataTable caption="Payments" columns={columns} rows={rows} rowKey={(x) => x.id} loading={loading} empty={<EmptyState icon={CreditCard} title="No payments match" action={<Button onClick={() => { setQ(""); setStatus(""); }}>Clear filters</Button>} />} />
      </Card>
    </div>
  );
}
