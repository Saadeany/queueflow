"use client";

import { useState } from "react";
import { LifeBuoy, Send } from "lucide-react";
import { platform, usePlatform, useSimulatedLoad, type MockTicket } from "@/lib/mock/platform";
import { dateTime } from "@/lib/format";
import { cn } from "@/lib/cn";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/form";
import { Badge, Card, DataTable, StatusBadge, Tabs, type Column } from "@/components/ui/data";
import { EmptyState, useToast } from "@/components/ui/feedback";
import { Drawer } from "@/components/ui/overlay";
import { PageHeader } from "@/components/shell/app-shell";

export function AdminSupport() {
  const p = usePlatform();
  const loading = useSimulatedLoad();
  const toast = useToast();
  const [tab, setTab] = useState<"all" | MockTicket["status"]>("all");
  const [openId, setOpenId] = useState<string | null>(null);
  const [reply, setReply] = useState("");
  const [err, setErr] = useState<string | undefined>();
  const open = p.tickets.find((t) => t.id === openId) ?? null;
  const rows = p.tickets.filter((t) => tab === "all" || t.status === tab);
  const count = (s: string) => p.tickets.filter((t) => t.status === s).length;

  const columns: Column<MockTicket>[] = [
    { key: "id", header: "Ticket", cell: (t) => <span className="font-mono text-xs text-muted">{t.id}</span>, hideBelow: "sm" },
    { key: "subject", header: "Subject", cell: (t) => (<div><p className="font-semibold text-fg">{t.subject}</p><p className="text-xs text-muted">{t.tenant} · {t.requester}</p></div>) },
    { key: "prio", header: "Priority", cell: (t) => <Badge tone={t.priority === "high" ? "danger" : t.priority === "normal" ? "info" : "neutral"}>{t.priority}</Badge>, hideBelow: "md" },
    { key: "status", header: "Status", cell: (t) => <StatusBadge status={t.status} /> },
    { key: "date", header: "Opened", cell: (t) => <span className="text-muted">{dateTime(t.createdAt)}</span>, hideBelow: "lg" },
  ];

  const send = () => {
    if (reply.trim().length < 2) return setErr("Write a reply first.");
    platform.replyTicket(open!.id, reply.trim());
    setReply("");
    setErr(undefined);
    toast({ tone: "success", title: "Reply added", description: "Preview: no email was sent." });
  };

  return (
    <div>
      <PageHeader title="Support" description="Requests from shop owners and teams." />
      <Card>
        <div className="border-b border-line p-3">
          <Tabs label="Ticket status" value={tab} onChange={setTab} tabs={[{ id: "all", label: "All", count: p.tickets.length }, { id: "open", label: "Open", count: count("open") }, { id: "in_progress", label: "In progress", count: count("in_progress") }, { id: "resolved", label: "Resolved", count: count("resolved") }]} />
        </div>
        <DataTable caption="Support tickets" columns={columns} rows={rows} rowKey={(t) => t.id} loading={loading} onRowClick={(t) => setOpenId(t.id)} empty={<EmptyState icon={LifeBuoy} title="Inbox zero" description="No tickets in this state." />} />
      </Card>
      <Drawer open={!!open} onClose={() => setOpenId(null)} title={open?.subject ?? ""} description={open ? `${open.id} · ${open.tenant}` : undefined} width="max-w-xl"
        footer={open && (<>
          {open.status !== "resolved" ? <Button onClick={() => { platform.setTicketStatus(open.id, "resolved"); toast({ tone: "success", title: `${open.id} resolved` }); }}>Mark resolved</Button> : <Button onClick={() => platform.setTicketStatus(open.id, "open")}>Reopen</Button>}
        </>)}>
        {open && (
          <div className="space-y-4">
            <StatusBadge status={open.status} />
            <ol className="space-y-3">
              {open.messages.map((m, i) => (
                <li key={i} className={cn("rounded-xl border p-3.5 text-sm", m.from === "agent" ? "border-primary/25 bg-primary-soft" : "border-line bg-surface")}>
                  <p className="text-xs text-muted"><span className="font-semibold text-fg">{m.name}</span> · {dateTime(m.at)}</p>
                  <p className="mt-1 text-fg">{m.text}</p>
                </li>
              ))}
            </ol>
            <Textarea label="Reply" value={reply} onChange={(e) => { setReply(e.target.value); setErr(undefined); }} error={err} disabled={open.status === "resolved"} hint={open.status === "resolved" ? "Reopen the ticket to reply." : undefined} />
            <Button variant="primary" icon={<Send className="size-4" />} onClick={send} disabled={open.status === "resolved"}>Send reply</Button>
          </div>
        )}
      </Drawer>
    </div>
  );
}
