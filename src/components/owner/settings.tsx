"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { BadgeCheck } from "lucide-react";
import { patch } from "@/lib/api";
import { useBranches, useTenant } from "@/lib/queries";
import { dateOnly } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Input, Switch, Textarea } from "@/components/ui/form";
import { Card, StatusBadge, Tabs } from "@/components/ui/data";
import { ErrorState, LoadingSkeleton, NotificationBanner, useToast } from "@/components/ui/feedback";
import { PageHeader } from "@/components/shell/app-shell";
import { BrandMonogram } from "@/components/brand/logo";

const schema = z.object({
  name: z.string().trim().min(2, "Business name is required.").max(80),
  tagline: z.string().trim().max(80, "Keep it under 80 characters."),
  supportEmail: z.string().trim().refine((v) => v === "" || /^\S+@\S+\.\S+$/.test(v), "Enter a valid email address."),
  website: z.string().trim().max(120),
  brandColor: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Use a hex color like #0F766E."),
  holdSeconds: z.number({ error: "Enter a number of seconds." }).int().min(15, "Minimum is 15 seconds.").max(900, "Maximum is 900 seconds."),
  trackingExpiryHours: z.number({ error: "Enter a number of hours." }).int().min(1, "Minimum is 1 hour.").max(72, "Maximum is 72 hours."),
  pickupInstructions: z.string().trim().min(5, "Add pickup instructions.").max(240),
  notifyOnReady: z.boolean(),
  notifyTitle: z.string().trim().min(2, "Add a title.").max(60),
  notifyBody: z.string().trim().min(2, "Add a message.").max(140),
  vibrate: z.boolean(),
  allowEmployeeHistory: z.boolean(),
  allowEmployeeCancel: z.boolean(),
});
type Values = z.infer<typeof schema>;
type Section = "business" | "branding" | "branches" | "orders" | "notifications" | "permissions" | "license";

export function SettingsView() {
  const q = useTenant();
  const branches = useBranches();
  const qc = useQueryClient();
  const toast = useToast();
  const [tab, setTab] = useState<Section>("business");
  const { register, handleSubmit, reset, watch, setValue, formState: { errors, isSubmitting, isDirty } } = useForm<Values>({ resolver: zodResolver(schema) });
  const [serverError, setServerError] = useState<string | null>(null);

  useEffect(() => {
    if (q.data) {
      const { name, settings: s } = q.data;
      reset({ name, tagline: s.tagline, supportEmail: s.supportEmail, website: s.website, brandColor: s.brandColor, holdSeconds: s.holdSeconds, trackingExpiryHours: s.trackingExpiryHours, pickupInstructions: s.pickupInstructions, notifyOnReady: s.notifyOnReady, notifyTitle: s.notifyTitle, notifyBody: s.notifyBody, vibrate: s.vibrate, allowEmployeeHistory: s.allowEmployeeHistory, allowEmployeeCancel: s.allowEmployeeCancel });
    }
  }, [q.data, reset]);

  const save = handleSubmit(async (v) => {
    setServerError(null);
    try {
      const { name, ...settings } = v;
      await patch("/api/tenant", { name, settings });
      await qc.invalidateQueries({ queryKey: ["tenant"] });
      toast({ tone: "success", title: "Settings saved", description: "Changes apply to new orders, displays and customer pages." });
    } catch (e) {
      setServerError((e as Error).message);
    }
  }, () => toast({ tone: "error", title: "Fix the highlighted fields", description: "Some settings are invalid. Check the other sections too." }));

  const v = watch();
  const tabs: { id: Section; label: string }[] = [
    { id: "business", label: "Business profile" },
    { id: "branding", label: "Branding" },
    { id: "branches", label: "Branch preferences" },
    { id: "orders", label: "Order settings" },
    { id: "notifications", label: "Notifications" },
    { id: "permissions", label: "Employee permissions" },
    { id: "license", label: "License" },
  ];
  const errorSections = new Set<Section>();
  if (errors.name || errors.tagline || errors.supportEmail || errors.website) errorSections.add("business");
  if (errors.brandColor) errorSections.add("branding");
  if (errors.holdSeconds || errors.trackingExpiryHours || errors.pickupInstructions) errorSections.add("orders");
  if (errors.notifyTitle || errors.notifyBody) errorSections.add("notifications");

  if (q.isLoading) return <LoadingSkeleton rows={4} />;
  if (q.isError) return <Card><ErrorState onRetry={() => q.refetch()} /></Card>;

  return (
    <div>
      <PageHeader title="Settings" description="Business-wide configuration." actions={tab !== "license" && tab !== "branches" ? <Button variant="primary" loading={isSubmitting} disabled={!isDirty} onClick={save}>Save changes</Button> : undefined} />
      <Tabs label="Settings sections" value={tab} onChange={setTab} tabs={tabs.map((t) => ({ ...t, label: errorSections.has(t.id) ? `${t.label} ⚠` : t.label }))} className="mb-5" />
      <form noValidate onSubmit={save}>
        <Card className="max-w-3xl p-5 sm:p-6">
          {serverError && <NotificationBanner className="mb-4" tone="error" title="Couldn't save">{serverError}</NotificationBanner>}
          {tab === "business" && (
            <div className="space-y-4">
              <Section title="Business profile" desc="Shown to customers on tracking pages and QR displays." />
              <Input label="Business name" required error={errors.name?.message} {...register("name")} />
              <Input label="Tagline" hint="Appears at the bottom of customer pages." error={errors.tagline?.message} {...register("tagline")} />
              <div className="grid gap-4 sm:grid-cols-2">
                <Input label="Support email" type="email" error={errors.supportEmail?.message} {...register("supportEmail")} />
                <Input label="Website" error={errors.website?.message} {...register("website")} />
              </div>
            </div>
          )}
          {tab === "branding" && (
            <div className="space-y-4">
              <Section title="Branding" desc="Your color is used for the monogram on customer pages and displays. Logo upload is coming soon." />
              <div className="flex items-end gap-4">
                <div className="flex-1"><Input label="Brand color" error={errors.brandColor?.message} {...register("brandColor")} /></div>
                <label className="mb-0.5 flex flex-col gap-1.5 text-sm font-medium text-fg">Pick
                  <input type="color" aria-label="Pick brand color" value={/^#[0-9a-fA-F]{6}$/.test(v.brandColor ?? "") ? v.brandColor : "#0f766e"} onChange={(e) => setValue("brandColor", e.target.value, { shouldDirty: true, shouldValidate: true })} className="h-11 w-16 cursor-pointer rounded-lg border border-line-strong bg-surface p-1" />
                </label>
              </div>
              <div className="flex items-center gap-3 rounded-xl border border-line p-4">
                <BrandMonogram name={v.name || "Business"} color={/^#[0-9a-fA-F]{6}$/.test(v.brandColor ?? "") ? v.brandColor : "#0F766E"} className="size-12" />
                <div><p className="text-sm font-semibold text-fg">{v.name}</p><p className="text-xs text-muted">Preview on customer pages</p></div>
              </div>
            </div>
          )}
          {tab === "branches" && (
            <div className="space-y-4">
              <Section title="Branch preferences" desc="Each branch has its own order prefix, time zone and displays." />
              <ul className="divide-y divide-line rounded-xl border border-line">
                {(branches.data?.branches ?? []).map((b) => (
                  <li key={b.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm">
                    <div><p className="font-medium text-fg">{b.name}</p><p className="text-xs text-muted">Prefix {b.code} · {b.timezone}</p></div>
                    <StatusBadge status={b.status} />
                  </li>
                ))}
              </ul>
              <Link href="/app/branches" className="inline-flex min-h-11 items-center text-sm font-medium text-primary-text hover:underline">Manage branches →</Link>
            </div>
          )}
          {tab === "orders" && (
            <div className="space-y-4">
              <Section title="Order settings" desc="How long QR codes stay on displays and what customers see." />
              <div className="grid gap-4 sm:grid-cols-2">
                <Input label="QR display time (seconds)" type="number" inputMode="numeric" hint="How long a new order's QR stays on displays before 'waiting for next order'." error={errors.holdSeconds?.message} {...register("holdSeconds", { valueAsNumber: true })} />
                <Input label="Tracking link expiry (hours)" type="number" inputMode="numeric" hint="Open orders older than this show as expired." error={errors.trackingExpiryHours?.message} {...register("trackingExpiryHours", { valueAsNumber: true })} />
              </div>
              <Textarea label="Pickup instructions" hint="Shown on the customer tracking page." error={errors.pickupInstructions?.message} {...register("pickupInstructions")} />
            </div>
          )}
          {tab === "notifications" && (
            <div className="space-y-4">
              <Section title="Notification preferences" desc="Customers opt in per order. Delivery depends on their browser and device." />
              <Switch label="Send a notification when an order is ready" checked={!!v.notifyOnReady} onChange={(c) => setValue("notifyOnReady", c, { shouldDirty: true })} />
              <Input label="Notification title" error={errors.notifyTitle?.message} {...register("notifyTitle")} />
              <Input label="Notification message" hint="Use {order} and {branch} placeholders." error={errors.notifyBody?.message} {...register("notifyBody")} />
              <Switch label="Request vibration" description="Applied only where the device and browser allow it." checked={!!v.vibrate} onChange={(c) => setValue("vibrate", c, { shouldDirty: true })} />
            </div>
          )}
          {tab === "permissions" && (
            <div className="space-y-2">
              <Section title="Employee permissions" desc="Managers always have these abilities. These switches apply to Cashiers and Employees." />
              <Switch label="Can view order history" description="Adds Order History to their navigation." checked={!!v.allowEmployeeHistory} onChange={(c) => setValue("allowEmployeeHistory", c, { shouldDirty: true })} />
              <div className="h-px bg-line" />
              <Switch label="Can cancel orders" description="Cancelled orders show a cancelled message to the customer." checked={!!v.allowEmployeeCancel} onChange={(c) => setValue("allowEmployeeCancel", c, { shouldDirty: true })} />
            </div>
          )}
          {tab === "license" && q.data && (
            <div className="space-y-4">
              <Section title="License" desc="Your QueueFlow license." />
              <div className="flex items-center gap-3 rounded-xl border border-ready/30 bg-ready-soft p-4"><BadgeCheck className="size-6 text-ready-fg" /><div><p className="text-sm font-semibold text-ready-fg">{q.data.license.type} license · {q.data.license.status}</p><p className="text-xs text-fg">One-time purchase. No renewals.</p></div></div>
              <dl className="grid gap-4 text-sm sm:grid-cols-3">
                <div><dt className="text-muted">License ID</dt><dd className="mt-0.5 font-mono font-medium text-fg">{q.data.license.id}</dd></div>
                <div><dt className="text-muted">Activated</dt><dd className="mt-0.5 font-medium text-fg">{dateOnly(q.data.license.activatedAt)}</dd></div>
                <div><dt className="text-muted">Branches in use</dt><dd className="mt-0.5 font-medium text-fg">{branches.data?.branches.length ?? "—"}</dd></div>
              </dl>
              <a href="mailto:support@queueflow.example?subject=License%20enquiry" className="inline-flex min-h-11 items-center text-sm font-medium text-primary-text hover:underline">Contact support about your license →</a>
            </div>
          )}
          <button type="submit" className="hidden" aria-hidden="true" tabIndex={-1} />
        </Card>
      </form>
    </div>
  );
}

function Section({ title, desc }: { title: string; desc: string }) {
  return (
    <div className="mb-2">
      <h2 className="text-lg font-semibold text-fg">{title}</h2>
      <p className="mt-0.5 text-sm text-muted">{desc}</p>
    </div>
  );
}
