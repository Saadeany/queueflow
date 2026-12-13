"use client";

import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { BookOpen, Copy, ExternalLink, KeyRound, MonitorSmartphone, MoreHorizontal, Pencil, Plus, ShieldOff, TriangleAlert } from "lucide-react";
import { patch, post } from "@/lib/api";
import { useBranches, useDisplays, useNow } from "@/lib/queries";
import type { DisplayDTO } from "@/lib/types";
import { relative } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/form";
import { Card, DataTable, StatusBadge, type Column } from "@/components/ui/data";
import { EmptyState, NotificationBanner, useToast } from "@/components/ui/feedback";
import { ConfirmationDialog, Dropdown, Modal } from "@/components/ui/overlay";
import { PageHeader } from "@/components/shell/app-shell";
import { useBranch } from "@/components/shell/contexts";

const schema = z.object({ name: z.string().trim().min(2, "Name the device so staff can recognise it."), branchId: z.string().min(1, "Choose a branch.") });
type Values = z.infer<typeof schema>;

export function DisplaysView() {
  const q = useDisplays();
  const { selected } = useBranch();
  const branchesQ = useBranches();
  const qc = useQueryClient();
  const toast = useToast();
  const now = useNow(5000);
  const [form, setForm] = useState<{ mode: "create" | "edit"; display?: DisplayDTO } | null>(null);
  const [reveal, setReveal] = useState<{ name: string; token: string; rotated?: boolean } | null>(null);
  const [revoke, setRevoke] = useState<DisplayDTO | null>(null);
  const [rotate, setRotate] = useState<DisplayDTO | null>(null);
  const [help, setHelp] = useState(false);
  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ["displays"] });
    void qc.invalidateQueries({ queryKey: ["branches"] });
  };
  const all = q.data?.displays ?? [];
  const rows = selected === "all" ? all : all.filter((d) => d.branchId === selected);

  const columns: Column<DisplayDTO>[] = [
    { key: "name", header: "Device", cell: (d) => (<div className="flex items-center gap-3"><span className="hidden size-9 items-center justify-center rounded-lg bg-neutral-soft text-muted sm:inline-flex"><MonitorSmartphone className="size-5" /></span><span className="font-semibold text-fg">{d.name}</span></div>) },
    { key: "branch", header: "Branch", cell: (d) => d.branchName, hideBelow: "sm" },
    { key: "conn", header: "Connection", cell: (d) => <StatusBadge status={d.connection} /> },
    { key: "seen", header: "Last seen", cell: (d) => <span className="text-muted">{d.lastSeenAt ? relative(d.lastSeenAt, now) : "Never"}</span>, hideBelow: "md" },
    { key: "reg", header: "Registration", cell: (d) => <StatusBadge status={d.status} label={d.status === "pending" ? "Awaiting setup" : d.status === "active" ? "Registered" : "Revoked"} />, hideBelow: "lg" },
    {
      key: "actions",
      header: <span className="sr-only">Actions</span>,
      align: "right",
      cell: (d) => (
        <Dropdown
          ariaLabel={`Actions for ${d.name}`}
          triggerClassName="inline-flex size-10 items-center justify-center rounded-lg text-muted hover:bg-neutral-soft hover:text-fg"
          trigger={<MoreHorizontal className="size-5" />}
          items={[
            { label: "Rename or reassign", icon: <Pencil />, onSelect: () => setForm({ mode: "edit", display: d }), disabled: d.status === "revoked" },
            { label: "Generate new setup link", icon: <KeyRound />, onSelect: () => setRotate(d), disabled: d.status === "revoked" },
            { label: "Revoke device", icon: <ShieldOff />, tone: "danger", separatorBefore: true, onSelect: () => setRevoke(d), disabled: d.status === "revoked" },
          ]}
        />
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="Displays"
        description="Customer-facing screens that show the current order's QR code. Each device has its own revocable credential."
        actions={<><Button icon={<BookOpen className="size-4" />} onClick={() => setHelp(true)}>Setup instructions</Button><Button variant="primary" icon={<Plus className="size-4" />} onClick={() => setForm({ mode: "create" })}>Register device</Button></>}
      />
      <Card>
        <DataTable
          caption="Display devices"
          columns={columns}
          rows={rows}
          rowKey={(d) => d.id}
          loading={q.isLoading}
          error={q.isError}
          onRetry={() => q.refetch()}
          empty={<EmptyState icon={MonitorSmartphone} title="No displays registered" description="Register a tablet or monitor to show QR codes to customers at the counter." action={<Button variant="primary" onClick={() => setForm({ mode: "create" })}>Register device</Button>} />}
        />
      </Card>

      <DisplayFormModal
        state={form}
        branches={(branchesQ.data?.branches ?? []).filter((b) => b.status === "active")}
        defaultBranch={typeof selected === "number" ? selected : undefined}
        onClose={() => setForm(null)}
        onSaved={(token, name) => {
          refresh();
          if (token) setReveal({ name, token });
        }}
      />
      <RevealModal data={reveal} onClose={() => setReveal(null)} />
      <ConfirmationDialog
        open={!!revoke}
        onClose={() => setRevoke(null)}
        title={`Revoke ${revoke?.name}?`}
        description="The device stops working immediately and shows a 'device removed' message. This is recorded in the audit log and can't be undone — register a new device instead."
        confirmLabel="Revoke device"
        onConfirm={async () => {
          if (!revoke) return;
          await patch(`/api/displays/${revoke.id}`, { action: "revoke" });
          toast({ tone: "success", title: `${revoke.name} revoked` });
          refresh();
        }}
      />
      <ConfirmationDialog
        open={!!rotate}
        onClose={() => setRotate(null)}
        tone="primary"
        title={`New setup link for ${rotate?.name}?`}
        description="The current link stops working at once. The device must be set up again with the new link."
        confirmLabel="Generate link"
        onConfirm={async () => {
          if (!rotate) return;
          const r = await patch<{ token: string }>(`/api/displays/${rotate.id}`, { action: "rotate" });
          refresh();
          setReveal({ name: rotate.name, token: r.token, rotated: true });
        }}
      />
      <Modal open={help} onClose={() => setHelp(false)} title="Display setup instructions" description="Takes about two minutes per device." footer={<Button variant="primary" onClick={() => setHelp(false)}>Got it</Button>}>
        <ol className="list-decimal space-y-3 pl-5 text-sm text-fg">
          <li><strong>Register the device</strong> here and give it a recognisable name, like &quot;Counter Display&quot;.</li>
          <li><strong>Copy the one-time setup link.</strong> For security it&apos;s shown only once and never stored in readable form.</li>
          <li>On the display tablet or monitor, open the link in a browser (or paste it at <code className="rounded bg-neutral-soft px-1 font-mono text-xs">/display</code>) and enter full-screen.</li>
          <li>The status here changes to <StatusBadge status="online" /> within seconds.</li>
        </ol>
        <NotificationBanner className="mt-4" title="Good to know">A branch can have several displays; they all show the latest order. Revoking a device signs it out instantly.</NotificationBanner>
      </Modal>
    </div>
  );
}

function DisplayFormModal({ state, branches, defaultBranch, onClose, onSaved }: { state: { mode: "create" | "edit"; display?: DisplayDTO } | null; branches: { id: number; name: string }[]; defaultBranch?: number; onClose: () => void; onSaved: (token: string | undefined, name: string) => void }) {
  const toast = useToast();
  const [serverError, setServerError] = useState<string | null>(null);
  // Clear the previous server error whenever the modal is opened for a new target (adjusted during render).
  const [prevState, setPrevState] = useState(state);
  if (state !== prevState) {
    setPrevState(state);
    if (state) setServerError(null);
  }
  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm<Values>({ resolver: zodResolver(schema) });
  // Depend on the primitive id, not the `branches` array: the parent rebuilds that array on every render
  // (it re-renders every few seconds), which would otherwise reset the form while the user is typing.
  const fallbackBranch = branches[0]?.id;
  useEffect(() => {
    if (state) {
      reset({ name: state.display?.name ?? "", branchId: String(state.display?.branchId ?? defaultBranch ?? fallbackBranch ?? "") });
    }
  }, [state, reset, defaultBranch, fallbackBranch]);
  const edit = state?.mode === "edit";
  const submit = handleSubmit(async (v) => {
    setServerError(null);
    try {
      if (edit) {
        await patch(`/api/displays/${state!.display!.id}`, { name: v.name, branchId: Number(v.branchId) });
        toast({ tone: "success", title: "Display updated" });
        onSaved(undefined, v.name);
      } else {
        const r = await post<{ token: string }>("/api/displays", { name: v.name, branchId: Number(v.branchId) });
        onSaved(r.token, v.name);
      }
      onClose();
    } catch (e) {
      setServerError((e as Error).message);
    }
  });
  return (
    <Modal open={!!state} onClose={onClose} title={edit ? "Rename or reassign display" : "Register display device"} description={edit ? undefined : "You'll get a one-time setup link for the device."} footer={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" loading={isSubmitting} onClick={submit}>{edit ? "Save changes" : "Register device"}</Button></>}>
      <form noValidate onSubmit={submit} className="space-y-4">
        <Input label="Device name" required placeholder="e.g. Counter Display" error={errors.name?.message} {...register("name")} />
        <Select label="Branch" options={branches.map((b) => ({ value: String(b.id), label: b.name }))} error={errors.branchId?.message} {...register("branchId")} />
        {serverError && <p role="alert" className="text-sm text-error-fg">{serverError}</p>}
        <button type="submit" className="hidden" aria-hidden="true" tabIndex={-1} />
      </form>
    </Modal>
  );
}

function RevealModal({ data, onClose }: { data: { name: string; token: string; rotated?: boolean } | null; onClose: () => void }) {
  const toast = useToast();
  // `data` is null during server render, so window is only touched in the browser.
  const url = data ? `${window.location.origin}/display/${data.token}` : "";
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      toast({ tone: "success", title: "Setup link copied" });
    } catch {
      toast({ tone: "error", title: "Couldn't copy", description: "Select the link and copy it manually." });
    }
  };
  return (
    <Modal open={!!data} onClose={onClose} title={data?.rotated ? "New setup link" : "Device registered"} description={data ? `Set up ${data.name} with this link.` : undefined} footer={<Button variant="primary" onClick={onClose}>I&apos;ve copied it</Button>}>
      <NotificationBanner tone="warning" icon={TriangleAlert} title="Shown only once">
        This link contains the device&apos;s secret credential. Anyone with it can show your QR codes, so don&apos;t share it publicly. You can revoke it any time.
      </NotificationBanner>
      <label htmlFor="setup-link" className="mb-1.5 mt-4 block text-sm font-medium text-fg">One-time setup link</label>
      <input id="setup-link" readOnly value={url} onFocus={(e) => e.currentTarget.select()} className="min-h-11 w-full rounded-lg border border-line-strong bg-neutral-soft px-3 font-mono text-xs text-fg" />
      <div className="mt-3 flex flex-wrap gap-2">
        <Button icon={<Copy className="size-4" />} onClick={copy}>Copy link</Button>
        <a href={url} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-line-strong bg-surface px-4 text-sm font-medium text-fg shadow-card hover:bg-neutral-soft"><ExternalLink className="size-4" /> Open display</a>
      </div>
    </Modal>
  );
}
