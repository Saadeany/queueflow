"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LogOut, ShieldCheck } from "lucide-react";
import { Card, StatusBadge } from "@/components/ui/data";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/shell/app-shell";
import { useBranch, useSession } from "@/components/shell/contexts";
import { ThemeSwitcher } from "@/components/shell/controls";
import { ChangePasswordModal } from "@/components/shell/change-password";
import { api } from "@/lib/api";
import { initials } from "@/lib/format";

export function AccountView() {
  const user = useSession();
  const { branches } = useBranch();
  const router = useRouter();
  const [pwOpen, setPwOpen] = useState(false);
  const mine = branches.filter((b) => user.branchIds.includes(b.id));
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="Account" description="Your profile and what you can do in QueueFlow." />
      <Card className="p-5 sm:p-6">
        <div className="flex items-center gap-4">
          <span className="inline-flex size-14 items-center justify-center rounded-full bg-primary-soft text-lg font-semibold text-primary-text">{initials(user.name)}</span>
          <div>
            <p className="text-lg font-semibold text-fg">{user.name}</p>
            <p className="text-sm text-muted">{user.email}</p>
          </div>
        </div>
        <dl className="mt-6 grid gap-4 text-sm sm:grid-cols-2">
          <div><dt className="text-muted">Business</dt><dd className="mt-0.5 font-medium text-fg">{user.tenantName}</dd></div>
          <div><dt className="text-muted">Role</dt><dd className="mt-0.5 font-medium text-fg">{user.jobTitle}</dd></div>
          <div className="sm:col-span-2">
            <dt className="text-muted">Branch access</dt>
            <dd className="mt-1.5 flex flex-wrap gap-2">
              {mine.length ? mine.map((b) => <StatusBadge key={b.id} status="active" label={b.name} />) : <span className="text-muted">No branches assigned</span>}
            </dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="text-muted">Permissions</dt>
            <dd className="mt-1.5 space-y-1 text-fg">
              <p className="flex items-center gap-2"><ShieldCheck className="size-4 text-ready" aria-hidden="true" /> Create orders and mark them ready</p>
              <p className="flex items-center gap-2"><ShieldCheck className={`size-4 ${user.canViewHistory ? "text-ready" : "text-muted"}`} aria-hidden="true" /> {user.canViewHistory ? "View order history" : "Order history is not enabled for your role"}</p>
              <p className="flex items-center gap-2"><ShieldCheck className={`size-4 ${user.canCancel ? "text-ready" : "text-muted"}`} aria-hidden="true" /> {user.canCancel ? "Cancel orders" : "Cancelling orders needs a manager"}</p>
            </dd>
          </div>
        </dl>
      </Card>
      <Card className="mt-4 divide-y divide-line">
        <div className="flex items-center justify-between gap-4 p-4 sm:px-6"><div><p className="text-sm font-medium text-fg">Theme</p><p className="text-xs text-muted">Saved on this device.</p></div><ThemeSwitcher /></div>
        <div className="flex items-center justify-between gap-4 p-4 sm:px-6"><div><p className="text-sm font-medium text-fg">Change password</p><p className="text-xs text-muted">Other devices are signed out when you change it. Forgot it? Use &quot;Forgot password&quot; on the sign-in page.</p></div><Button onClick={() => setPwOpen(true)}>Change</Button></div>
        <div className="flex items-center justify-between gap-4 p-4 sm:px-6"><div><p className="text-sm font-medium text-fg">Sign out</p><p className="text-xs text-muted">End your session on this device.</p></div>
          <Button icon={<LogOut className="size-4" />} onClick={async () => { await api("/api/auth/logout", { method: "POST" }).catch(() => {}); router.push("/login"); router.refresh(); }}>Sign out</Button>
        </div>
      </Card>
      <ChangePasswordModal open={pwOpen} onClose={() => setPwOpen(false)} />
    </div>
  );
}
