"use client";

import { useEffect, useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Eye, MoreHorizontal, Pencil, Plus, Power, Store } from "lucide-react";
import { api, patch, post } from "@/lib/api";
import { useBranches, useDisplays, useTeam } from "@/lib/queries";
import type { BranchDTO } from "@/lib/types";
import { relative } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Checkbox, Input, Select } from "@/components/ui/form";
import { Card, DataTable, StatusBadge, type Column } from "@/components/ui/data";
import { EmptyState, useToast } from "@/components/ui/feedback";
import { ConfirmationDialog, Dropdown, Drawer, Modal } from "@/components/ui/overlay";
import { PageHeader } from "@/components/shell/app-shell";

const TZ = [
  { value: "Africa/Cairo", label: "Cairo (GMT+2/+3)" },
  { value: "Asia/Riyadh", label: "Riyadh (GMT+3)" },
  { value: "Asia/Dubai", label: "Dubai (GMT+4)" },
  { value: "Europe/London", label: "London" },
];

const schema = z.object({
  name: z.string().trim().min(2, "Branch name must be at least 2 characters.").max(60),
  code: z.string().trim().min(1, "Enter a short code, e.g. A.").max(4, "Up to 4 characters."),
  address: z.string().trim().max(200),
  phone: z.string().trim().max(40),
  email: z.string().trim().refine((v) => v === "" || /^\S+@\S+\.\S+$/.test(v), "Enter a valid email address."),
  timezone: z.string().min(1),
});
type Values = z.infer<typeof schema>;

export function BranchesView() {
  const q = useBranches();
  const qc = useQueryClient();
  const toast = useToast();
  const [form, setForm] = useState<{ mode: "create" | "edit"; branch?: BranchDTO } | null>(null);
  const [detail, setDetail] = useState<number | null>(null);
  const [toggle, setToggle] = useState<BranchDTO | null>(null);
  const rows = q.data?.branches ?? [];
  const detailBranch = rows.find((b) => b.id === detail) ?? null;
  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ["branches"] });
    void qc.invalidateQueries({ queryKey: ["analytics"] });
  };

  const columns: Column<BranchDTO>[] = [
    { key: "name", header: "Branch", cell: (b) => (<div><p className="font-semibold text-fg">{b.name}</p><p className="text-xs text-muted">Order prefix {b.code}</p></div>) },
    { key: "addr", header: "Address", cell: (b) => <span className="text-muted">{b.address || "—"}</span>, hideBelow: "lg" },
    { key: "status", header: "Status", cell: (b) => <StatusBadge status={b.status} /> },
    { key: "displays", header: "Displays", cell: (b) => (b.displaysTotal ? `${b.displaysOnline}/${b.displaysTotal} online` : <span className="text-muted">None</span>), hideBelow: "md" },
    { key: "team", header: "Team", cell: (b) => b.employeeCount, hideBelow: "md" },
    { key: "active", header: "Active orders", cell: (b) => <span className="tabular-nums">{b.activeOrders}</span>, hideBelow: "sm" },
    {
      key: "actions",
      header: <span className="sr-only">Actions</span>,
      align: "right",
      cell: (b) => (
        <Dropdown
          ariaLabel={`Actions for ${b.name}`}
          triggerClassName="inline-flex size-10 items-center justify-center rounded-lg text-muted hover:bg-neutral-soft hover:text-fg"
          trigger={<MoreHorizontal className="size-5" />}
          items={[
            { label: "View details", icon: <Eye />, onSelect: () => setDetail(b.id) },
            { label: "Edit branch", icon: <Pencil />, onSelect: () => setForm({ mode: "edit", branch: b }) },
            { label: b.status === "active" ? "Deactivate" : "Activate", icon: <Power />, tone: b.status === "active" ? "danger" : undefined, separatorBefore: true, onSelect: () => (b.status === "active" ? setToggle(b) : setStatus(b, "active")) },
          ]}
        />
      ),
    },
  ];

  async function setStatus(b: BranchDTO, status: "active" | "inactive") {
    try {
      await patch(`/api/branches/${b.id}`, { status });
      toast({ tone: "success", title: `${b.name} ${status === "active" ? "activated" : "deactivated"}` });
      refresh();
    } catch (e) {
      toast({ tone: "error", title: "Couldn't update branch", description: (e as Error).message });
      throw e;
    }
  }

  return (
    <div>
      <PageHeader title="Branches" description="Locations that create orders and run QR displays." actions={<Button variant="primary" icon={<Plus className="size-4" />} onClick={() => setForm({ mode: "create" })}>Create branch</Button>} />
      <Card>
        <DataTable
          caption="Branches"
          columns={columns}
          rows={rows}
          rowKey={(b) => b.id}
          loading={q.isLoading}
          error={q.isError}
          onRetry={() => q.refetch()}
          onRowClick={(b) => setDetail(b.id)}
          empty={<EmptyState icon={Store} title="No branches yet" description="Create your first branch to start taking orders and registering displays." action={<Button variant="primary" onClick={() => setForm({ mode: "create" })}>Create branch</Button>} />}
        />
      </Card>

      <BranchFormModal state={form} onClose={() => setForm(null)} onSaved={refresh} />
      <ConfirmationDialog
        open={!!toggle}
        onClose={() => setToggle(null)}
        title={`Deactivate ${toggle?.name}?`}
        description="Employees won't be able to create orders here and its displays will stop showing new QR codes. Existing orders stay available."
        confirmLabel="Deactivate branch"
        onConfirm={() => toggle && setStatus(toggle, "inactive")}
      />
      <BranchDrawer branch={detailBranch} onClose={() => setDetail(null)} onEdit={(b) => { setDetail(null); setForm({ mode: "edit", branch: b }); }} />
    </div>
  );
}

function BranchFormModal({ state, onClose, onSaved }: { state: { mode: "create" | "edit"; branch?: BranchDTO } | null; onClose: () => void; onSaved: () => void }) {
  const toast = useToast();
  const [serverError, setServerError] = useState<string | null>(null);
  // Clear the previous server error whenever the modal is opened for a new target (adjusted during render).
  const [prevState, setPrevState] = useState(state);
  if (state !== prevState) {
    setPrevState(state);
    if (state) setServerError(null);
  }
  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm<Values>({ resolver: zodResolver(schema) });
  useEffect(() => {
    if (state) {
      reset({ name: state.branch?.name ?? "", code: state.branch?.code ?? "", address: state.branch?.address ?? "", phone: state.branch?.phone ?? "", email: state.branch?.email ?? "", timezone: state.branch?.timezone ?? "Africa/Cairo" });
    }
  }, [state, reset]);
  const edit = state?.mode === "edit";
  const submit = handleSubmit(async (v) => {
    setServerError(null);
    try {
      if (edit) await patch(`/api/branches/${state!.branch!.id}`, v);
      else await post("/api/branches", v);
      toast({ tone: "success", title: edit ? "Branch updated" : "Branch created", description: v.name });
      onSaved();
      onClose();
    } catch (e) {
      setServerError((e as Error).message);
    }
  });
  return (
    <Modal open={!!state} onClose={onClose} title={edit ? "Edit branch" : "Create branch"} description="Branch details appear on its QR display and customer tracking pages." footer={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" loading={isSubmitting} onClick={submit}>{edit ? "Save changes" : "Create branch"}</Button></>}>
      <form noValidate onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
        <Input label="Name" required error={errors.name?.message} {...register("name")} />
        <Input label="Order prefix" required hint="Short code, e.g. A" error={errors.code?.message} {...register("code")} />
        <div className="sm:col-span-2"><Input label="Address" error={errors.address?.message} {...register("address")} /></div>
        <Input label="Phone" type="tel" error={errors.phone?.message} {...register("phone")} />
        <Input label="Contact email" type="email" error={errors.email?.message} {...register("email")} />
        <div className="sm:col-span-2"><Select label="Time zone" options={TZ} {...register("timezone")} /></div>
        {serverError && <p role="alert" className="text-sm text-error-fg sm:col-span-2">{serverError}</p>}
        <button type="submit" className="hidden" aria-hidden="true" tabIndex={-1} />
      </form>
    </Modal>
  );
}

function BranchDrawer({ branch, onClose, onEdit }: { branch: BranchDTO | null; onClose: () => void; onEdit: (b: BranchDTO) => void }) {
  const team = useTeam();
  const displays = useDisplays();
  const qc = useQueryClient();
  const toast = useToast();
  const [busy, setBusy] = useState<number | null>(null);
  const employees = useMemo(() => (team.data?.team ?? []).filter((m) => m.role === "employee" && m.status !== "deactivated"), [team.data]);
  const ds = (displays.data?.displays ?? []).filter((d) => d.branchId === branch?.id && d.status !== "revoked");

  const assign = async (id: number, ids: number[]) => {
    setBusy(id);
    try {
      await api(`/api/team/${id}`, { method: "PATCH", json: { branchIds: ids } });
      await Promise.all([qc.invalidateQueries({ queryKey: ["team"] }), qc.invalidateQueries({ queryKey: ["branches"] })]);
    } catch (e) {
      toast({ tone: "error", title: "Couldn't change access", description: (e as Error).message });
    } finally {
      setBusy(null);
    }
  };

  return (
    <Drawer open={!!branch} onClose={onClose} title={branch?.name ?? ""} description={branch?.address || undefined} footer={branch && <Button icon={<Pencil className="size-4" />} onClick={() => onEdit(branch)}>Edit branch</Button>}>
      {branch && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={branch.status} />
            <span className="text-sm text-muted">Order prefix {branch.code} · {branch.timezone}</span>
          </div>
          <dl className="grid grid-cols-2 gap-4 text-sm">
            <div><dt className="text-muted">Phone</dt><dd className="mt-0.5 font-medium text-fg">{branch.phone || "—"}</dd></div>
            <div><dt className="text-muted">Email</dt><dd className="mt-0.5 break-all font-medium text-fg">{branch.email || "—"}</dd></div>
            <div><dt className="text-muted">Active orders</dt><dd className="mt-0.5 font-medium text-fg">{branch.activeOrders}</dd></div>
            <div><dt className="text-muted">Created</dt><dd className="mt-0.5 font-medium text-fg">{relative(branch.createdAt)}</dd></div>
          </dl>
          <section aria-labelledby="bd-displays">
            <h3 id="bd-displays" className="mb-2 text-sm font-semibold text-fg">Displays</h3>
            {ds.length ? (
              <ul className="divide-y divide-line rounded-xl border border-line">
                {ds.map((d) => (
                  <li key={d.id} className="flex items-center justify-between gap-3 px-3.5 py-3 text-sm">
                    <span className="font-medium text-fg">{d.name}</span>
                    <StatusBadge status={d.connection} />
                  </li>
                ))}
              </ul>
            ) : (
              <p className="rounded-xl border border-dashed border-line-strong p-4 text-sm text-muted">No displays assigned. Register one under Displays.</p>
            )}
          </section>
          <section aria-labelledby="bd-team">
            <h3 id="bd-team" className="mb-1 text-sm font-semibold text-fg">Assigned employees</h3>
            <p className="mb-3 text-sm text-muted">Employees can only see orders for branches assigned to them.</p>
            {employees.length === 0 ? (
              <p className="text-sm text-muted">No employees yet.</p>
            ) : (
              <ul className="space-y-1">
                {employees.map((m) => {
                  const has = m.branchIds.includes(branch.id);
                  return (
                    <li key={m.id} className="rounded-lg px-1 py-1.5">
                      <Checkbox
                        checked={has}
                        disabled={busy === m.id || (has && m.branchIds.length === 1)}
                        onChange={() => assign(m.id, has ? m.branchIds.filter((b) => b !== branch.id) : [...m.branchIds, branch.id])}
                        label={<>{m.name} <span className="text-muted">· {m.jobTitle}{m.status === "invited" ? " · invited" : ""}</span></>}
                        description={has && m.branchIds.length === 1 ? "Their only branch — assign another first." : undefined}
                      />
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>
      )}
    </Drawer>
  );
}
