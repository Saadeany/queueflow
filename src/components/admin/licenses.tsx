"use client";

import { useState } from "react";
import Link from "next/link";
import { Eye, KeyRound, MoreHorizontal, RefreshCw, ShieldCheck, ShieldOff } from "lucide-react";
import { platform, usePlatform, useSimulatedLoad, type MockLicense } from "@/lib/mock/platform";
import { dateOnly, dateTime } from "@/lib/format";
import { Card, DataTable, StatusBadge, type Column } from "@/components/ui/data";
import { NotificationBanner, useToast } from "@/components/ui/feedback";
import { ConfirmationDialog, Drawer, Dropdown } from "@/components/ui/overlay";
import { PageHeader } from "@/components/shell/app-shell";

export function AdminLicenses() {
  const p = usePlatform();
  const loading = useSimulatedLoad();
  const toast = useToast();
  const [openId, setOpenId] = useState<string | null>(null);
  const [revoke, setRevoke] = useState<MockLicense | null>(null);
  const [reissue, setReissue] = useState<MockLicense | null>(null);
  const open = p.licenses.find((l) => l.id === openId) ?? null;

  const columns: Column<MockLicense>[] = [
    { key: "id", header: "License ID", cell: (l) => <span className="font-mono font-medium text-fg">{l.id}</span> },
    { key: "tenant", header: "Tenant", cell: (l) => l.tenant },
    { key: "type", header: "Model", cell: (l) => l.type, hideBelow: "md" },
    { key: "act", header: "Activated", cell: (l) => <span className="text-muted">{dateOnly(l.activatedAt)}</span>, hideBelow: "sm" },
    { key: "status", header: "Status", cell: (l) => <StatusBadge status={l.status} /> },
    {
      key: "a", header: <span className="sr-only">Actions</span>, align: "right",
      cell: (l) => (
        <Dropdown
          ariaLabel={`Actions for ${l.id}`}
          triggerClassName="inline-flex size-10 items-center justify-center rounded-lg text-muted hover:bg-neutral-soft hover:text-fg"
          trigger={<MoreHorizontal className="size-5" />}
          items={[
            { label: "View history", icon: <Eye />, onSelect: () => setOpenId(l.id) },
            { label: "Reissue license key", icon: <RefreshCw />, onSelect: () => setReissue(l), disabled: l.status === "revoked" },
            l.status === "active"
              ? { label: "Revoke license", icon: <ShieldOff />, tone: "danger" as const, separatorBefore: true, onSelect: () => setRevoke(l) }
              : { label: "Reinstate license", icon: <ShieldCheck />, separatorBefore: true, onSelect: () => { platform.reinstateLicense(l); toast({ tone: "success", title: `${l.id} reinstated` }); } },
          ]}
        />
      ),
    },
  ];

  return (
    <div>
      <PageHeader title="Licenses" description="One lifetime license per tenant." />
      <NotificationBanner className="mb-5" tone="info" icon={KeyRound} title="Active policy: Lifetime license">
        Up to {p.settings.licensePolicy.defaultBranchLimit} branches per license with a {p.settings.licensePolicy.graceDays}-day grace period. The licensing model is configurable in <Link href="/admin/settings" className="font-semibold underline">Platform Settings</Link>.
      </NotificationBanner>
      <Card>
        <DataTable caption="Licenses" columns={columns} rows={p.licenses} rowKey={(l) => l.id} loading={loading} onRowClick={(l) => setOpenId(l.id)} />
      </Card>
      <Drawer open={!!open} onClose={() => setOpenId(null)} title={open?.id ?? ""} description={open ? `${open.tenant} · ${open.type}` : undefined}>
        {open && (
          <div className="space-y-5">
            <StatusBadge status={open.status} />
            <h3 className="text-sm font-semibold text-fg">License history</h3>
            <ol className="relative space-y-4 border-l border-line pl-5">
              {[...open.history].reverse().map((h, i) => (
                <li key={i} className="relative text-sm">
                  <span className="absolute -left-[25px] top-1.5 size-2.5 rounded-full bg-primary" aria-hidden="true" />
                  <p className="font-medium text-fg">{h.event}</p>
                  <p className="text-muted">{h.actor} · {dateTime(h.at)}</p>
                </li>
              ))}
            </ol>
          </div>
        )}
      </Drawer>
      <ConfirmationDialog open={!!revoke} onClose={() => setRevoke(null)} title={`Revoke ${revoke?.id}?`} description={`${revoke?.tenant} loses access to QueueFlow features at the end of the grace period. Recorded in the audit log.`} confirmLabel="Revoke license" requireText="REVOKE" onConfirm={() => { platform.revokeLicense(revoke!, "Revoked by admin"); toast({ tone: "success", title: `${revoke!.id} revoked` }); }} />
      <ConfirmationDialog open={!!reissue} onClose={() => setReissue(null)} tone="primary" title="Reissue license key?" description="The previous key stops working. The tenant owner is notified." confirmLabel="Reissue key" onConfirm={() => { platform.reissueLicense(reissue!); toast({ tone: "success", title: "License key reissued" }); }} />
    </div>
  );
}
