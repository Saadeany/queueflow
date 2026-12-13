"use client";

import { useState } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Ban, Mail, MailPlus, MoreHorizontal, Send, ExternalLink } from "lucide-react";
import { platform, usePlatform, useSimulatedLoad, type MockInvitation } from "@/lib/mock/platform";
import { dateOnly } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/form";
import { Card, DataTable, StatusBadge, Tabs, type Column } from "@/components/ui/data";
import { EmptyState, useToast } from "@/components/ui/feedback";
import { ConfirmationDialog, Dropdown, Modal } from "@/components/ui/overlay";
import { PageHeader } from "@/components/shell/app-shell";

const schema = z.object({
  email: z.string().trim().min(1, "Enter the owner's email.").email("Enter a valid email address."),
  business: z.string().trim().min(2, "Enter the business name."),
  days: z.string(),
});

export function AdminInvitations() {
  const p = usePlatform();
  const loading = useSimulatedLoad();
  const toast = useToast();
  const [tab, setTab] = useState<"all" | MockInvitation["status"]>("all");
  const [create, setCreate] = useState(false);
  const [revoke, setRevoke] = useState<MockInvitation | null>(null);
  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm<z.infer<typeof schema>>({ resolver: zodResolver(schema), defaultValues: { days: "7" } });
  const count = (s: string) => p.invitations.filter((i) => i.status === s).length;
  const rows = p.invitations.filter((i) => tab === "all" || i.status === tab);

  const submit = handleSubmit(async (v) => {
    await new Promise((r) => setTimeout(r, 400));
    platform.createInvitation(v.email, v.business, Number(v.days));
    toast({ tone: "success", title: "Invitation created", description: `${v.email} · email delivery isn't configured in this preview.` });
    setCreate(false);
    reset({ email: "", business: "", days: "7" });
  });

  const columns: Column<MockInvitation>[] = [
    { key: "email", header: "Owner email", cell: (i) => <span className="font-medium text-fg">{i.email}</span> },
    { key: "biz", header: "Business", cell: (i) => i.business, hideBelow: "sm" },
    { key: "status", header: "Status", cell: (i) => <StatusBadge status={i.status} /> },
    { key: "created", header: "Created", cell: (i) => <span className="text-muted">{dateOnly(i.createdAt)}</span>, hideBelow: "md" },
    { key: "exp", header: "Expires", cell: (i) => <span className="text-muted">{dateOnly(i.expiresAt)}</span>, hideBelow: "md" },
    {
      key: "a", header: <span className="sr-only">Actions</span>, align: "right",
      cell: (i) => (
        <Dropdown
          ariaLabel={`Actions for ${i.email}`}
          triggerClassName="inline-flex size-10 items-center justify-center rounded-lg text-muted hover:bg-neutral-soft hover:text-fg"
          trigger={<MoreHorizontal className="size-5" />}
          items={[
            { label: "Resend invitation", icon: <Send />, disabled: i.status === "accepted" || i.status === "revoked", onSelect: () => { platform.resendInvitation(i); toast({ tone: "success", title: "Invitation re-issued", description: "New 7-day expiry (preview: no email sent)." }); } },
            { label: "Preview invitation page", icon: <ExternalLink />, onSelect: () => window.open(`/invite/${i.token}`, "_blank") },
            { label: "Revoke", icon: <Ban />, tone: "danger", separatorBefore: true, disabled: i.status !== "pending", onSelect: () => setRevoke(i) },
          ]}
        />
      ),
    },
  ];

  return (
    <div>
      <PageHeader title="Invitations" description="QueueFlow is invitation-only. Invite a business owner to create a tenant." actions={<Button variant="primary" icon={<MailPlus className="size-4" />} onClick={() => setCreate(true)}>Create invitation</Button>} />
      <Card>
        <div className="border-b border-line p-3">
          <Tabs label="Invitation status" value={tab} onChange={setTab} tabs={[{ id: "all", label: "All", count: p.invitations.length }, { id: "pending", label: "Pending", count: count("pending") }, { id: "accepted", label: "Accepted", count: count("accepted") }, { id: "expired", label: "Expired", count: count("expired") }, { id: "revoked", label: "Revoked", count: count("revoked") }]} />
        </div>
        <DataTable caption="Invitations" columns={columns} rows={rows} rowKey={(i) => i.id} loading={loading} empty={<EmptyState icon={Mail} title="No invitations here" description="Create an invitation to onboard a new business." action={<Button variant="primary" onClick={() => setCreate(true)}>Create invitation</Button>} />} />
      </Card>
      <p className="mt-3 text-xs text-muted">Owners open <Link className="font-medium text-primary-text underline" href="/invite/demo-valid">the invitation link</Link> to review their business details and create an account.</p>

      <Modal open={create} onClose={() => setCreate(false)} title="Create invitation" description="The owner gets a single-use link to set up their account." footer={<><Button onClick={() => setCreate(false)}>Cancel</Button><Button variant="primary" loading={isSubmitting} onClick={submit}>Create invitation</Button></>}>
        <form noValidate onSubmit={submit} className="space-y-4">
          <Input label="Owner email" type="email" required error={errors.email?.message} {...register("email")} />
          <Input label="Business name" required error={errors.business?.message} {...register("business")} />
          <Select label="Expires after" options={[{ value: "3", label: "3 days" }, { value: "7", label: "7 days (default)" }, { value: "14", label: "14 days" }]} {...register("days")} />
          <button type="submit" className="hidden" aria-hidden="true" tabIndex={-1} />
        </form>
      </Modal>
      <ConfirmationDialog open={!!revoke} onClose={() => setRevoke(null)} title="Revoke this invitation?" description={`${revoke?.email} will no longer be able to use their link. This is recorded in the audit log.`} confirmLabel="Revoke invitation" onConfirm={() => { platform.revokeInvitation(revoke!); toast({ tone: "success", title: "Invitation revoked" }); }} />
    </div>
  );
}
