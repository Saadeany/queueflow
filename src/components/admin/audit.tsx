"use client";

import { useMemo, useState } from "react";
import { FileClock } from "lucide-react";
import { usePlatform, useSimulatedLoad, type MockAudit } from "@/lib/mock/platform";
import { dateTime } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { SearchInput, Select } from "@/components/ui/form";
import { Card, DataTable, StatusBadge, type Column } from "@/components/ui/data";
import { EmptyState } from "@/components/ui/feedback";
import { Drawer } from "@/components/ui/overlay";
import { PageHeader } from "@/components/shell/app-shell";

export function AdminAuditLogs() {
  const p = usePlatform();
  const loading = useSimulatedLoad();
  const [q, setQ] = useState("");
  const [result, setResult] = useState("");
  const [tenant, setTenant] = useState("");
  const [open, setOpen] = useState<MockAudit | null>(null);
  const tenants = useMemo(() => Array.from(new Set(p.audit.map((a) => a.tenant))).sort(), [p.audit]);
  const rows = p.audit.filter((a) => (!result || a.result === result) && (!tenant || a.tenant === tenant) && (!q || `${a.actor} ${a.action} ${a.resource}`.toLowerCase().includes(q.toLowerCase())));

  const columns: Column<MockAudit>[] = [
    { key: "at", header: "Timestamp", cell: (a) => <span className="whitespace-nowrap tabular-nums text-muted">{dateTime(a.at)}</span> },
    { key: "actor", header: "Actor", cell: (a) => <span className="font-medium text-fg">{a.actor}</span> },
    { key: "action", header: "Action", cell: (a) => <code className="rounded bg-neutral-soft px-1.5 py-0.5 font-mono text-xs text-fg">{a.action}</code> },
    { key: "res", header: "Resource", cell: (a) => a.resource, hideBelow: "md" },
    { key: "tenant", header: "Tenant", cell: (a) => <span className="text-muted">{a.tenant}</span>, hideBelow: "lg" },
    { key: "result", header: "Result", cell: (a) => <StatusBadge status={a.result === "denied" ? "denied_access" : a.result} label={a.result[0].toUpperCase() + a.result.slice(1)} /> },
  ];

  return (
    <div>
      <PageHeader title="Audit logs" description="Sensitive actions across the platform. Entries are append-only." />
      <Card>
        <div className="grid gap-3 border-b border-line p-4 sm:grid-cols-2 lg:grid-cols-[1fr_11rem_14rem]">
          <SearchInput value={q} onChange={setQ} placeholder="Search actor, action or resource" label="Search audit logs" className="sm:col-span-2 lg:col-span-1" />
          <Select aria-label="Result" label="" value={result} onChange={(e) => setResult(e.target.value)} options={[{ value: "", label: "All results" }, { value: "success", label: "Success" }, { value: "denied", label: "Denied" }, { value: "failed", label: "Failed" }]} />
          <Select aria-label="Tenant" label="" value={tenant} onChange={(e) => setTenant(e.target.value)} options={[{ value: "", label: "All tenants" }, ...tenants.map((t) => ({ value: t, label: t }))]} />
        </div>
        <DataTable caption="Audit log entries" columns={columns} rows={rows} rowKey={(a) => a.id} loading={loading} pageSize={12} onRowClick={setOpen} empty={<EmptyState icon={FileClock} title="No entries match" description="Adjust the filters to see more events." action={<Button onClick={() => { setQ(""); setResult(""); setTenant(""); }}>Clear filters</Button>} />} />
      </Card>
      <Drawer open={!!open} onClose={() => setOpen(null)} title="Audit entry" description={open ? dateTime(open.at) : undefined}>
        {open && (
          <div className="space-y-5">
            <dl className="grid grid-cols-2 gap-4 text-sm">
              {[["Actor", open.actor], ["Action", open.action], ["Resource", open.resource], ["Tenant", open.tenant]].map(([k, v]) => <div key={k}><dt className="text-muted">{k}</dt><dd className="mt-0.5 break-all font-medium text-fg">{v}</dd></div>)}
              <div><dt className="text-muted">Result</dt><dd className="mt-1"><StatusBadge status={open.result === "denied" ? "denied_access" : open.result} label={open.result} /></dd></div>
            </dl>
            <div>
              <h3 className="mb-2 text-sm font-semibold text-fg">Metadata</h3>
              <pre className="overflow-x-auto rounded-xl bg-neutral-soft p-4 font-mono text-xs text-fg">{JSON.stringify(open.metadata, null, 2)}</pre>
            </div>
          </div>
        )}
      </Drawer>
    </div>
  );
}
