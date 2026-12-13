"use client";

import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { MailPlus, MoreHorizontal, Send, ShieldCheck, UserCog, UserMinus, UserPlus, Users, UserCheck } from "lucide-react";
import { patch, post } from "@/lib/api";
import { useBranches, useTeam } from "@/lib/queries";
import type { TeamMemberDTO } from "@/lib/types";
import { relative } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Checkbox, Input, Select } from "@/components/ui/form";
import { Card, DataTable, StatusBadge, type Column } from "@/components/ui/data";
import { EmptyState, useToast } from "@/components/ui/feedback";
import { ConfirmationDialog, Dropdown, Modal } from "@/components/ui/overlay";
import { PageHeader } from "@/components/shell/app-shell";

const ROLES = ["Manager", "Cashier", "Employee"].map((v) => ({ value: v, label: v }));
const inviteSchema = z.object({
  name: z.string().trim().min(2, "Enter the employee's name."),
  email: z.string().trim().min(1, "Enter an email address.").email("Enter a valid email address."),
  jobTitle: z.enum(["Manager", "Cashier", "Employee"]),
});

export function TeamView() {
  const q = useTeam();
  const branchesQ = useBranches();
  const qc = useQueryClient();
  const toast = useToast();
  const [invite, setInvite] = useState(false);
  const [edit, setEdit] = useState<TeamMemberDTO | null>(null);
  const [deactivate, setDeactivate] = useState<TeamMemberDTO | null>(null);
  const branches = branchesQ.data?.branches ?? [];
  const bname = (id: number) => branches.find((b) => b.id === id)?.name ?? "—";
  const rows = q.data?.team ?? [];
  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ["team"] });
    void qc.invalidateQueries({ queryKey: ["branches"] });
  };

  const run = async (fn: () => Promise<unknown>, ok: string) => {
    try {
      await fn();
      toast({ tone: "success", title: ok });
      refresh();
    } catch (e) {
      toast({ tone: "error", title: "Couldn't complete that", description: (e as Error).message });
      throw e;
    }
  };

  const resend = async (m: TeamMemberDTO) => {
    try {
      const r = await patch<{ emailSent?: boolean }>(`/api/team/${m.id}`, { resend: true });
      toast(
        r.emailSent
          ? { tone: "success", title: `Invitation re-sent to ${m.email}`, description: "The previous link no longer works." }
          : { tone: "warning", title: "New invitation created, but the email couldn't be sent", description: "Check the email settings, then try Resend again." },
      );
      refresh();
    } catch (e) {
      toast({ tone: "error", title: "Couldn't complete that", description: (e as Error).message });
    }
  };

  const columns: Column<TeamMemberDTO>[] = [
    { key: "name", header: "Member", cell: (m) => (<div><p className="font-semibold text-fg">{m.name}</p><p className="text-xs text-muted">{m.email}</p></div>) },
    { key: "role", header: "Role", cell: (m) => m.jobTitle },
    { key: "branches", header: "Branch access", cell: (m) => <span className="text-muted">{m.branchIds.length === branches.length && branches.length > 1 ? "All branches" : m.branchIds.map(bname).join(", ") || "—"}</span>, hideBelow: "md" },
    { key: "status", header: "Status", cell: (m) => <StatusBadge status={m.status} /> },
    { key: "seen", header: "Last active", cell: (m) => <span className="text-muted">{m.status === "invited" ? `Invited ${relative(m.invitedAt)}` : relative(m.lastLoginAt)}</span>, hideBelow: "lg" },
    {
      key: "actions",
      header: <span className="sr-only">Actions</span>,
      align: "right",
      cell: (m) =>
        m.role === "owner" ? (
          <span className="inline-flex items-center gap-1 text-xs text-muted"><ShieldCheck className="size-4" /> Owner</span>
        ) : (
          <Dropdown
            ariaLabel={`Actions for ${m.name}`}
            triggerClassName="inline-flex size-10 items-center justify-center rounded-lg text-muted hover:bg-neutral-soft hover:text-fg"
            trigger={<MoreHorizontal className="size-5" />}
            items={[
              { label: "Change role & branches", icon: <UserCog />, onSelect: () => setEdit(m), disabled: m.status === "deactivated" },
              ...(m.status === "invited" ? [{ label: "Resend invitation", icon: <Send />, onSelect: () => void resend(m) }] : []),
              m.status === "deactivated"
                ? { label: "Reactivate", icon: <UserCheck />, separatorBefore: true, onSelect: () => run(() => patch(`/api/team/${m.id}`, { status: "active" }), `${m.name} reactivated`).catch(() => {}) }
                : { label: "Deactivate", icon: <UserMinus />, tone: "danger" as const, separatorBefore: true, onSelect: () => setDeactivate(m) },
            ]}
          />
        ),
    },
  ];

  return (
    <div>
      <PageHeader title="Team" description="Invite employees and control which branches they can work in." actions={<Button variant="primary" icon={<UserPlus className="size-4" />} onClick={() => setInvite(true)}>Invite employee</Button>} />
      <Card>
        <DataTable
          caption="Team members"
          columns={columns}
          rows={rows}
          rowKey={(m) => m.id}
          loading={q.isLoading}
          error={q.isError}
          onRetry={() => q.refetch()}
          empty={<EmptyState icon={Users} title="No team members" description="Invite your first employee to get them creating orders." action={<Button variant="primary" onClick={() => setInvite(true)}>Invite employee</Button>} />}
        />
      </Card>
      <InviteModal open={invite} onClose={() => setInvite(false)} onDone={refresh} />
      <EditModal member={edit} onClose={() => setEdit(null)} onDone={refresh} />
      <ConfirmationDialog
        open={!!deactivate}
        onClose={() => setDeactivate(null)}
        title={`Deactivate ${deactivate?.name}?`}
        description="They'll be signed out and lose access immediately. You can reactivate them at any time."
        confirmLabel="Deactivate"
        onConfirm={() => deactivate && run(() => patch(`/api/team/${deactivate.id}`, { status: "deactivated" }), `${deactivate.name} deactivated`)}
      />
    </div>
  );
}

function BranchChecks({ value, onChange, error }: { value: number[]; onChange: (v: number[]) => void; error?: string }) {
  const { data } = useBranches();
  const branches = (data?.branches ?? []).filter((b) => b.status === "active");
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-medium text-fg">Branch access</legend>
      <div className="grid gap-2 sm:grid-cols-2">
        {branches.map((b) => (
          <div key={b.id} className="rounded-lg border border-line-strong px-3 py-2.5">
            <Checkbox label={b.name} checked={value.includes(b.id)} onChange={(e) => onChange(e.target.checked ? [...value, b.id] : value.filter((x) => x !== b.id))} />
          </div>
        ))}
      </div>
      {error && <p role="alert" className="mt-1.5 text-xs text-error-fg">{error}</p>}
    </fieldset>
  );
}

function InviteModal({ open, onClose, onDone }: { open: boolean; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const [ids, setIds] = useState<number[]>([]);
  const [branchError, setBranchError] = useState<string | undefined>();
  const [serverError, setServerError] = useState<string | null>(null);
  // Start from a clean slate each time the modal opens (state adjusted during render, not in an effect).
  const [prevOpen, setPrevOpen] = useState(open);
  if (open !== prevOpen) {
    setPrevOpen(open);
    if (open) {
      setIds([]);
      setBranchError(undefined);
      setServerError(null);
    }
  }
  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm<z.infer<typeof inviteSchema>>({ resolver: zodResolver(inviteSchema), defaultValues: { jobTitle: "Cashier" } });
  useEffect(() => {
    if (open) reset({ name: "", email: "", jobTitle: "Cashier" });
  }, [open, reset]);
  const submit = handleSubmit(async (v) => {
    if (!ids.length) return setBranchError("Choose at least one branch.");
    setServerError(null);
    try {
      const r = await post<{ emailSent: boolean }>("/api/team", { ...v, branchIds: ids });
      toast(
        r.emailSent
          ? { tone: "success", title: "Invitation sent", description: `We emailed ${v.email}. The link works for 7 days.` }
          : { tone: "warning", title: "Invitation created, but the email couldn't be sent", description: `${v.name} is listed as Invited. Check the email settings, then use Resend invitation.` },
      );
      onDone();
      onClose();
    } catch (e) {
      setServerError((e as Error).message);
    }
  });
  return (
    <Modal open={open} onClose={onClose} title="Invite employee" description="They'll get one dashboard for creating orders and marking them ready." footer={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" icon={<MailPlus className="size-4" />} loading={isSubmitting} onClick={submit}>Send invitation</Button></>}>
      <form noValidate onSubmit={submit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Full name" required error={errors.name?.message} {...register("name")} />
          <Select label="Role" options={ROLES} {...register("jobTitle")} />
        </div>
        <Input label="Email" type="email" required error={errors.email?.message} {...register("email")} />
        <BranchChecks value={ids} onChange={(v) => { setIds(v); setBranchError(undefined); }} error={branchError} />
        <p className="text-xs text-muted">We&apos;ll email them a link to choose their password. The link works for 7 days and can be used once.</p>
        {serverError && <p role="alert" className="text-sm text-error-fg">{serverError}</p>}
        <button type="submit" className="hidden" aria-hidden="true" tabIndex={-1} />
      </form>
    </Modal>
  );
}

function EditModal({ member, onClose, onDone }: { member: TeamMemberDTO | null; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const [title, setTitle] = useState("Cashier");
  const [ids, setIds] = useState<number[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | undefined>();
  // Load the selected member's values when the modal targets a new member (adjusted during render).
  const [prevMember, setPrevMember] = useState(member);
  if (member !== prevMember) {
    setPrevMember(member);
    if (member) {
      setTitle(member.jobTitle);
      setIds(member.branchIds);
      setError(undefined);
    }
  }
  const save = async () => {
    if (!member) return;
    if (!ids.length) return setError("Choose at least one branch.");
    setBusy(true);
    try {
      await patch(`/api/team/${member.id}`, { jobTitle: title, branchIds: ids });
      toast({ tone: "success", title: "Access updated", description: member.name });
      onDone();
      onClose();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal open={!!member} onClose={onClose} title={`Edit ${member?.name ?? ""}`} description="Managers can always view history and cancel orders. Other roles follow your permission settings." footer={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" loading={busy} onClick={save}>Save changes</Button></>}>
      <div className="space-y-4">
        <Select label="Role" options={ROLES} value={title} onChange={(e) => setTitle(e.target.value)} />
        <BranchChecks value={ids} onChange={(v) => { setIds(v); setError(undefined); }} error={error} />
      </div>
    </Modal>
  );
}
