"use client";

import { useState } from "react";
import { Eye, History, KeyRound, MoreHorizontal, PauseCircle, PlayCircle, Store } from "lucide-react";
import { platform, usePlatform, useSimulatedLoad, type MockTenant } from "@/lib/mock/platform";
import { dateOnly, dateTime } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { SearchInput, Select } from "@/components/ui/form";
import { Card, DataTable, StatusBadge, Tabs, type Column } from "@/components/ui/data";
import { EmptyState, useToast } from "@/components/ui/feedback";
import { ConfirmationDialog, Drawer, Dropdown } from "@/components/ui/overlay";
import { PageHeader } from "@/components/shell/app-shell";

type DrawerTab = "overview" | "branches" | "license" | "history";

export function AdminTenants() {
  const p = usePlatform();
  const loading = useSimulatedLoad();
  const toast = useToast();
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [view, setView] = useState<{ id: number; tab: DrawerTab } | null>(null);
  const [suspend, setSuspend] = useState<MockTenant | null>(null);
  const [reactivate, setReactivate] = useState<MockTenant | null>(null);

  const rows = p.tenants.filter((t) => (!status || t.status === status) && (!q || `${t.name} ${t.owner} ${t.ownerEmail}`.toLowerCase().includes(q.toLowerCase())));
  const tenant = p.tenants.find((t) => t.id === view?.id) ?? null;

  const columns: Column<MockTenant>[] = [
    { key: "name", header: "Business", cell: (t) => <span className="font-semibold text-fg">{t.name}</span> },
    { key: "owner", header: "Owner", cell: (t) => (<div><p className="text-fg">{t.owner}</p><p className="text-xs text-muted">{t.ownerEmail}</p></div>), hideBelow: "md" },
    { key: "branches", header: "Branches", cell: (t) => t.branches, hideBelow: "sm" },
    { key: "license", header: "License", cell: (t) => <StatusBadge status={t.licenseStatus} />, hideBelow: "lg" },
    { key: "status", header: "Status", cell: (t) => <StatusBadge status={t.status} /> },
    { key: "date", header: "Registered", cell: (t) => <span className="text-muted">{dateOnly(t.registeredAt)}</span>, hideBelow: "lg" },
    {
      key: "actions", header: <span className="sr-only">Actions</span>, align: "right",
      cell: (t) => (
        <Dropdown
          ariaLabel={`Actions for ${t.name}`}
          triggerClassName="inline-flex size-10 items-center justify-center rounded-lg text-muted hover:bg-neutral-soft hover:text-fg"
          trigger={<MoreHorizontal className="size-5" />}
          items={[
            { label: "View tenant", icon: <Eye />, onSelect: () => setView({ id: t.id, tab: "overview" }) },
            { label: "Inspect branches", icon: <Store />, onSelect: () => setView({ id: t.id, tab: "branches" }) },
            { label: "Inspect license", icon: <KeyRound />, onSelect: () => setView({ id: t.id, tab: "license" }) },
            { label: "Review history", icon: <History />, onSelect: () => setView({ id: t.id, tab: "history" }) },
            t.status === "active"
              ? { label: "Suspend tenant", icon: <PauseCircle />, tone: "danger" as const, separatorBefore: true, onSelect: () => setSuspend(t) }
              : { label: "Reactivate tenant", icon: <PlayCircle />, separatorBefore: true, onSelect: () => setReactivate(t) },
          ]}
        />
      ),
    },
  ];

  return (
    <div>
      <PageHeader title="Tenants" description="Every business on the platform." />
      <Card>
        <div className="grid gap-3 border-b border-line p-4 sm:grid-cols-[1fr_12rem]">
          <SearchInput value={q} onChange={setQ} placeholder="Search business, owner or email" label="Search tenants" />
          <Select aria-label="Tenant status" label="" value={status} onChange={(e) => setStatus(e.target.value)} options={[{ value: "", label: "All statuses" }, { value: "active", label: "Active" }, { value: "suspended", label: "Suspended" }]} />
        </div>
        <DataTable caption="Tenants" columns={columns} rows={rows} rowKey={(t) => t.id} loading={loading} onRowClick={(t) => setView({ id: t.id, tab: "overview" })} empty={<EmptyState icon={Store} title="No tenants match" description="Try a different search or status filter." action={<Button onClick={() => { setQ(""); setStatus(""); }}>Clear filters</Button>} />} />
      </Card>

      <Drawer open={!!tenant} onClose={() => setView(null)} title={tenant?.name ?? ""} description={tenant ? `${tenant.owner} · ${tenant.ownerEmail}` : undefined} width="max-w-xl">
        {tenant && view && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-2"><StatusBadge status={tenant.status} /><StatusBadge status={tenant.licenseStatus} label={`License ${tenant.licenseStatus}`} /></div>
            <Tabs label="Tenant details" value={view.tab} onChange={(tab) => setView({ id: tenant.id, tab })} tabs={[{ id: "overview", label: "Overview" }, { id: "branches", label: "Branches", count: tenant.branches }, { id: "license", label: "License" }, { id: "history", label: "History" }]} />
            {view.tab === "overview" && (
              <dl className="grid grid-cols-2 gap-4 text-sm">
                {[["Registered", dateOnly(tenant.registeredAt)], ["Branches", tenant.branches], ["Displays", tenant.displays], ["Orders (30 days)", tenant.orders30d.toLocaleString()], ["License ID", tenant.licenseId], ["Plan", "Lifetime"]].map(([k, v]) => (
                  <div key={k as string}><dt className="text-muted">{k}</dt><dd className="mt-0.5 font-medium text-fg">{v}</dd></div>
                ))}
              </dl>
            )}
            {view.tab === "branches" && (
              <ul className="divide-y divide-line rounded-xl border border-line">
                {tenant.branchNames.map((b) => <li key={b} className="flex items-center justify-between px-4 py-3 text-sm"><span className="font-medium text-fg">{b}</span><StatusBadge status={tenant.status === "active" ? "active" : "suspended"} /></li>)}
              </ul>
            )}
            {view.tab === "license" && (
              <div className="space-y-2 text-sm">
                <p className="text-fg"><span className="font-mono font-semibold">{tenant.licenseId}</span> · Lifetime</p>
                <p className="text-muted">Status: {tenant.licenseStatus}. Manage actions from the Licenses page.</p>
              </div>
            )}
            {view.tab === "history" && (
              <ol className="space-y-3">
                {p.audit.filter((a) => a.tenant === tenant.name).slice(0, 8).map((a) => (
                  <li key={a.id} className="rounded-lg border border-line p-3 text-sm"><p className="font-medium text-fg">{a.action}</p><p className="text-muted">{a.actor} · {dateTime(a.at)} · {a.result}</p></li>
                ))}
                {p.audit.filter((a) => a.tenant === tenant.name).length === 0 && <p className="text-sm text-muted">No recorded events for this tenant.</p>}
              </ol>
            )}
          </div>
        )}
      </Drawer>

      <ConfirmationDialog
        open={!!suspend}
        onClose={() => setSuspend(null)}
        title={`Suspend ${suspend?.name}?`}
        description="All of this tenant's users are signed out and their displays stop updating. Customers' tracking links keep working. This is recorded in the audit log."
        confirmLabel="Suspend tenant"
        requireText="SUSPEND"
        onConfirm={() => { platform.suspendTenant(suspend!, "Suspended by admin"); toast({ tone: "success", title: `${suspend!.name} suspended`, description: "Mock action — recorded in the preview audit log." }); }}
      />
      <ConfirmationDialog
        open={!!reactivate}
        onClose={() => setReactivate(null)}
        tone="primary"
        title={`Reactivate ${reactivate?.name}?`}
        description="Users regain access immediately."
        confirmLabel="Reactivate tenant"
        onConfirm={() => { platform.reactivateTenant(reactivate!); toast({ tone: "success", title: `${reactivate!.name} reactivated` }); }}
      />
    </div>
  );
}
