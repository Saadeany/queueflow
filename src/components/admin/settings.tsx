"use client";

import { useState } from "react";
import { platform, usePlatform, type PlatformSettings } from "@/lib/mock/platform";
import { Button } from "@/components/ui/button";
import { Input, Select, Switch } from "@/components/ui/form";
import { Card, Tabs } from "@/components/ui/data";
import { NotificationBanner, useToast } from "@/components/ui/feedback";
import { ConfirmationDialog } from "@/components/ui/overlay";
import { PageHeader } from "@/components/shell/app-shell";

type Sec = keyof PlatformSettings;
const SENSITIVE: Sec[] = ["auth", "licensePolicy", "security", "ops"];
const LABELS: Record<Sec, string> = { profile: "Platform profile", auth: "Authentication", invitations: "Invitation defaults", licensePolicy: "License policies", notifications: "Notifications", security: "Security", ops: "Operations" };

export function AdminSettings() {
  const { settings } = usePlatform();
  const toast = useToast();
  const [tab, setTab] = useState<Sec>("profile");
  const [draft, setDraft] = useState<PlatformSettings>(settings);
  const [confirm, setConfirm] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  // Keep the draft in sync when the stored settings change (state adjusted during render, not in an effect).
  const [prevSettings, setPrevSettings] = useState(settings);
  if (settings !== prevSettings) {
    setPrevSettings(settings);
    setDraft(settings);
  }

  const up = <K extends Sec>(k: K, patch: Partial<PlatformSettings[K]>) => setDraft((d) => ({ ...d, [k]: { ...d[k], ...patch } }));
  const dirty = JSON.stringify(draft[tab]) !== JSON.stringify(settings[tab]);

  const validate = () => {
    const e: Record<string, string> = {};
    const d = draft;
    if (tab === "profile" && !/^\S+@\S+\.\S+$/.test(d.profile.supportEmail)) e.supportEmail = "Enter a valid email address.";
    if (tab === "profile" && d.profile.name.trim().length < 2) e.name = "Platform name is required.";
    if (tab === "auth" && (d.auth.sessionHours < 1 || d.auth.sessionHours > 72)) e.sessionHours = "Between 1 and 72 hours.";
    if (tab === "auth" && (d.auth.passwordMinLength < 8 || d.auth.passwordMinLength > 64)) e.passwordMinLength = "Between 8 and 64 characters.";
    if (tab === "invitations" && (d.invitations.expiryDays < 1 || d.invitations.expiryDays > 30)) e.expiryDays = "Between 1 and 30 days.";
    if (tab === "notifications" && !/^\S+@\S+\.\S+$/.test(d.notifications.alertEmail)) e.alertEmail = "Enter a valid email address.";
    if (tab === "security" && d.security.auditRetentionDays < 90) e.auditRetentionDays = "Audit logs must be kept for at least 90 days.";
    if (tab === "ops" && (d.ops.heartbeatSeconds < 5 || d.ops.heartbeatSeconds > 120)) e.heartbeatSeconds = "Between 5 and 120 seconds.";
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const commit = () => {
    platform.saveSettings(tab, draft[tab] as never);
    toast({ tone: "success", title: `${LABELS[tab]} saved`, description: "Recorded in the preview audit log." });
  };
  const save = () => {
    if (!validate()) return;
    if (SENSITIVE.includes(tab)) setConfirm(true);
    else commit();
  };
  const num = (v: string) => (v === "" ? NaN : Number(v));

  return (
    <div>
      <PageHeader title="Platform settings" description="Global configuration. Sensitive sections require confirmation." actions={<Button variant="primary" disabled={!dirty} onClick={save}>Save changes</Button>} />
      <Tabs label="Settings sections" value={tab} onChange={(t) => { setTab(t); setErrors({}); }} className="mb-5" tabs={(Object.keys(LABELS) as Sec[]).map((k) => ({ id: k, label: LABELS[k] }))} />
      <Card className="max-w-3xl space-y-4 p-5 sm:p-6">
        {SENSITIVE.includes(tab) && <NotificationBanner tone="warning" title="Sensitive section">Changes here affect every tenant and need an extra confirmation when you save.</NotificationBanner>}
        {tab === "profile" && (<>
          <Input label="Platform name" value={draft.profile.name} error={errors.name} onChange={(e) => up("profile", { name: e.target.value })} />
          <Input label="Support email" type="email" value={draft.profile.supportEmail} error={errors.supportEmail} onChange={(e) => up("profile", { supportEmail: e.target.value })} />
          <Input label="Status page URL" value={draft.profile.statusPage} onChange={(e) => up("profile", { statusPage: e.target.value })} />
        </>)}
        {tab === "auth" && (<>
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Session length (hours)" type="number" value={String(draft.auth.sessionHours)} error={errors.sessionHours} onChange={(e) => up("auth", { sessionHours: num(e.target.value) })} />
            <Input label="Minimum password length" type="number" value={String(draft.auth.passwordMinLength)} error={errors.passwordMinLength} onChange={(e) => up("auth", { passwordMinLength: num(e.target.value) })} />
          </div>
          <Switch label="Require two-factor authentication for admins" checked={draft.auth.require2fa} onChange={(v) => up("auth", { require2fa: v })} />
          <Switch label="Invitation-only registration" description="Public shop registration is never allowed." checked={draft.auth.inviteOnly} disabled onChange={() => {}} />
        </>)}
        {tab === "invitations" && (<>
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Default expiry (days)" type="number" value={String(draft.invitations.expiryDays)} error={errors.expiryDays} onChange={(e) => up("invitations", { expiryDays: num(e.target.value) })} />
            <Input label="Maximum resends" type="number" value={String(draft.invitations.maxResends)} onChange={(e) => up("invitations", { maxResends: num(e.target.value) })} />
          </div>
          <Switch label="Require terms acceptance" checked={draft.invitations.requireTerms} onChange={(v) => up("invitations", { requireTerms: v })} />
        </>)}
        {tab === "licensePolicy" && (<>
          <Select label="Licensing model" options={[{ value: "lifetime", label: "Lifetime (current)" }, { value: "annual", label: "Annual subscription (not yet available)", disabled: true }, { value: "monthly", label: "Monthly subscription (not yet available)", disabled: true }]} value={draft.licensePolicy.model} onChange={(e) => up("licensePolicy", { model: e.target.value as "lifetime" })} />
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Default branch limit" type="number" value={String(draft.licensePolicy.defaultBranchLimit)} onChange={(e) => up("licensePolicy", { defaultBranchLimit: num(e.target.value) })} />
            <Input label="Grace period after revocation (days)" type="number" value={String(draft.licensePolicy.graceDays)} onChange={(e) => up("licensePolicy", { graceDays: num(e.target.value) })} />
          </div>
        </>)}
        {tab === "notifications" && (<>
          <Input label="Operations alert email" type="email" value={draft.notifications.alertEmail} error={errors.alertEmail} onChange={(e) => up("notifications", { alertEmail: e.target.value })} />
          <Switch label="Alert on failed payments" checked={draft.notifications.failedPayments} onChange={(v) => up("notifications", { failedPayments: v })} />
          <Switch label="Alert when a tenant is suspended" checked={draft.notifications.tenantSuspended} onChange={(v) => up("notifications", { tenantSuspended: v })} />
          <Switch label="Weekly platform digest" checked={draft.notifications.weeklyDigest} onChange={(v) => up("notifications", { weeklyDigest: v })} />
        </>)}
        {tab === "security" && (<>
          <Switch label="Restrict admin access to an IP allowlist" checked={draft.security.ipAllowlist} onChange={(v) => up("security", { ipAllowlist: v })} />
          <Switch label="Sign out all users when a tenant is suspended" checked={draft.security.signOutOnSuspend} onChange={(v) => up("security", { signOutOnSuspend: v })} />
          <Input label="Audit log retention (days)" type="number" value={String(draft.security.auditRetentionDays)} error={errors.auditRetentionDays} onChange={(e) => up("security", { auditRetentionDays: num(e.target.value) })} />
        </>)}
        {tab === "ops" && (<>
          <Switch label="Maintenance mode" description="Shows a maintenance notice to all non-admin users." checked={draft.ops.maintenanceMode} onChange={(v) => up("ops", { maintenanceMode: v })} />
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Display heartbeat (seconds)" type="number" value={String(draft.ops.heartbeatSeconds)} error={errors.heartbeatSeconds} onChange={(e) => up("ops", { heartbeatSeconds: num(e.target.value) })} />
            <Input label="Tracking data retention (days)" type="number" value={String(draft.ops.trackingRetentionDays)} onChange={(e) => up("ops", { trackingRetentionDays: num(e.target.value) })} />
          </div>
        </>)}
      </Card>
      <ConfirmationDialog open={confirm} onClose={() => setConfirm(false)} tone="primary" title={`Save ${LABELS[tab]}?`} description="This is a sensitive platform setting. Type CONFIRM to apply it to all tenants." confirmLabel="Apply changes" requireText="CONFIRM" onConfirm={commit} />
    </div>
  );
}
