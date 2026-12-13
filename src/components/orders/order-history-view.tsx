"use client";

import { useDeferredValue, useMemo, useState } from "react";
import Link from "next/link";
import { Download, ExternalLink, History } from "lucide-react";
import { useOrdersQuery } from "@/lib/queries";
import type { OrderDTO } from "@/lib/types";
import { api, ApiError } from "@/lib/api";
import { clock, dateTime, downloadCsv, duration } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { DatePicker, SearchInput, Select } from "@/components/ui/form";
import { Card, DataTable, StatusBadge, type Column } from "@/components/ui/data";
import { PermissionDenied, useToast } from "@/components/ui/feedback";
import { Drawer } from "@/components/ui/overlay";
import { PageHeader } from "@/components/shell/app-shell";
import { useBranch, useSession } from "@/components/shell/contexts";

const OUTCOME: Record<string, string> = { delivered: "Delivered", failed: "Failed", expired: "Subscription expired", not_enabled: "Not enabled", denied: "Permission denied" };
const EXPORT_LIMIT = 5000;

export function OrderHistoryView({ scope }: { scope: "owner" | "employee" }) {
  const user = useSession();
  const toast = useToast();
  const { branches, selected, setSelected, allowAll } = useBranch();
  const [q, setQ] = useState("");
  const dq = useDeferredValue(q);
  const [status, setStatus] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [open, setOpen] = useState<OrderDTO | null>(null);
  const [exporting, setExporting] = useState(false);
  const owner = scope === "owner";

  const params = {
    branchId: typeof selected === "number" ? String(selected) : undefined,
    status: status || undefined,
    q: dq.trim() || undefined,
    from: from ? new Date(`${from}T00:00:00`).toISOString() : undefined,
    to: to ? new Date(`${to}T23:59:59`).toISOString() : undefined,
    history: "1",
  };
  const query = useOrdersQuery({ ...params, limit: "500" }, owner ? 10_000 : false);
  const rows = useMemo(() => query.data?.orders ?? [], [query.data]);

  const columns: Column<OrderDTO>[] = [
    { key: "pos", header: "Order", cell: (o) => <span className="font-semibold text-fg tabular-nums">{o.posNumber}</span> },
    { key: "branch", header: "Branch", cell: (o) => o.branchName, hideBelow: "md" },
    { key: "status", header: "Status", cell: (o) => <StatusBadge status={o.status} /> },
    { key: "created", header: "Created", cell: (o) => <span className="tabular-nums">{dateTime(o.createdAt)}</span> },
    { key: "prep", header: "Prep time", cell: (o) => <span className="tabular-nums">{duration(o.prepSeconds)}</span>, hideBelow: "sm" },
    ...(owner ? [{ key: "notify", header: "Notification", cell: (o: OrderDTO) => (o.notifyOutcome ? <StatusBadge status={o.notifyOutcome} label={OUTCOME[o.notifyOutcome]} /> : <span className="text-muted">—</span>), hideBelow: "lg" as const }] : []),
    { key: "by", header: "Created by", cell: (o) => o.createdByName, hideBelow: "lg" },
  ];

  if (query.error instanceof ApiError && (query.error.status === 403 || query.error.code === "HISTORY_FORBIDDEN")) {
    return <PermissionDenied title="Order history isn't enabled for your role" description="Ask a manager to enable history access, or review recent orders on the Operations page." action={<Link href="/work" className="text-sm font-medium text-primary-text underline">Back to Operations</Link>} />;
  }

  const exportCsv = async () => {
    setExporting(true);
    try {
      const qs = new URLSearchParams(
        Object.entries({ ...params, limit: String(EXPORT_LIMIT) }).filter(([, v]) => v !== undefined && v !== "") as [string, string][],
      ).toString();
      const res = await api<{ orders: OrderDTO[] }>(`/api/orders?${qs}`);
      const all = res.orders;
      downloadCsv(`queueflow-orders-${new Date().toISOString().slice(0, 10)}.csv`, [
        ["Order", "Branch", "Status", "Created", "Ready", "Prep seconds", "Notification", "Created by", "Marked ready by"],
        ...all.map((o) => [o.posNumber, o.branchName, o.status, o.createdAt, o.readyAt, o.prepSeconds, o.notifyOutcome, o.createdByName, o.readyByName]),
      ]);
      const truncated = all.length >= EXPORT_LIMIT;
      toast(
        truncated
          ? { tone: "warning", title: `Exported the newest ${EXPORT_LIMIT} orders`, description: "More orders match your filters. Narrow the date range and export again for the rest." }
          : { tone: "success", title: `Exported ${all.length} orders`, description: "Downloaded as CSV using your current filters." },
      );
    } catch (e) {
      toast({ tone: "error", title: "Couldn't export orders", description: e instanceof Error ? e.message : "Try again." });
    } finally {
      setExporting(false);
    }
  };

  return (
    <div>
      <PageHeader
        title={owner ? "Orders" : "Order History"}
        description={owner ? "Every order across your branches. Filter, inspect and export." : `Recent orders for your branches · signed in as ${user.name}.`}
        actions={owner ? <Button icon={<Download className="size-4" />} onClick={exportCsv} loading={exporting} disabled={!rows.length}>Export CSV</Button> : undefined}
      />
      <Card>
        <div className="grid gap-3 border-b border-line p-4 sm:grid-cols-2 lg:grid-cols-5">
          <SearchInput value={q} onChange={setQ} placeholder="Search order number" label="Search orders" className="lg:col-span-1" />
          <Select aria-label="Branch" label="" value={String(selected)} onChange={(e) => setSelected(e.target.value === "all" ? "all" : Number(e.target.value))} options={[...(allowAll || branches.length > 1 ? [{ value: "all", label: "All branches" }] : []), ...branches.map((b) => ({ value: String(b.id), label: b.name }))]} />
          <Select aria-label="Status" label="" value={status} onChange={(e) => setStatus(e.target.value)} options={[{ value: "", label: "All statuses" }, { value: "preparing", label: "Preparing" }, { value: "ready", label: "Ready" }, { value: "completed", label: "Collected" }, { value: "cancelled", label: "Cancelled" }]} />
          <DatePicker aria-label="From date" label="" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} />
          <DatePicker aria-label="To date" label="" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} />
        </div>
        <DataTable
          caption="Order history"
          columns={columns}
          rows={rows}
          rowKey={(o) => o.id}
          loading={query.isLoading}
          error={query.isError}
          onRetry={() => query.refetch()}
          onRowClick={setOpen}
          pageSize={12}
          empty={
            <div className="p-2">
              <EmptyHistory filtered={!!(q || status || from || to)} onClear={() => { setQ(""); setStatus(""); setFrom(""); setTo(""); }} />
            </div>
          }
        />
      </Card>

      <Drawer open={!!open} onClose={() => setOpen(null)} title={open ? `Order ${open.posNumber}` : ""} description={open ? `${open.branchName} · created ${dateTime(open.createdAt)}` : undefined} footer={open && (open.status === "preparing" || open.status === "ready") ? <a href={`/track/${open.trackToken}`} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-primary-text hover:underline"><ExternalLink className="size-4" /> Open customer view</a> : undefined}>
        {open && (
          <div className="space-y-5">
            <StatusBadge status={open.status} className="px-3 py-1.5 text-sm" />
            <dl className="grid grid-cols-2 gap-x-4 gap-y-4 text-sm">
              {[
                ["POS order number", open.posNumber],
                ["Branch", open.branchName],
                ["Created", dateTime(open.createdAt)],
                ["Created by", open.createdByName],
                ["Marked ready", open.readyAt ? clock(open.readyAt) : "—"],
                ["Marked ready by", open.readyByName ?? "—"],
                ["Preparation time", duration(open.prepSeconds)],
                ["Collected", open.completedAt ? dateTime(open.completedAt) : "—"],
                ["Cancelled", open.cancelledAt ? dateTime(open.cancelledAt) : "—"],
                ["Customer notification", open.notifyOutcome ? OUTCOME[open.notifyOutcome] : open.subscribers ? "Opted in — pending" : "—"],
              ].map(([k, v]) => (
                <div key={k}>
                  <dt className="text-muted">{k}</dt>
                  <dd className="mt-0.5 font-medium text-fg tabular-nums">{v}</dd>
                </div>
              ))}
            </dl>
          </div>
        )}
      </Drawer>
    </div>
  );
}

function EmptyHistory({ filtered, onClear }: { filtered: boolean; onClear: () => void }) {
  return (
    <div className="flex flex-col items-center px-6 py-12 text-center">
      <span className="mb-4 inline-flex size-12 items-center justify-center rounded-full bg-neutral-soft text-muted"><History className="size-6" /></span>
      <h3 className="text-base font-semibold text-fg">{filtered ? "No orders match your filters" : "No orders yet"}</h3>
      <p className="mt-1 max-w-sm text-sm text-muted">{filtered ? "Try a different search, status or date range." : "Orders appear here as soon as your team creates them."}</p>
      {filtered && <Button className="mt-5" onClick={onClear}>Clear filters</Button>}
    </div>
  );
}
