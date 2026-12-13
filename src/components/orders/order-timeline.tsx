import { Check, ChefHat, PackageCheck, Receipt } from "lucide-react";
import { cn } from "@/lib/cn";
import { clock } from "@/lib/format";

export function OrderTimeline({ status, createdAt, readyAt }: { status: "preparing" | "ready"; createdAt: string; readyAt: string | null }) {
  const steps = [
    { label: "Order received", icon: Receipt, state: "done" as const, time: clock(createdAt) },
    { label: "Preparing", icon: ChefHat, state: status === "preparing" ? ("current" as const) : ("done" as const), time: status === "preparing" ? "In progress" : "Done" },
    { label: "Ready for pickup", icon: PackageCheck, state: status === "ready" ? ("done" as const) : ("upcoming" as const), time: status === "ready" ? clock(readyAt) : "Up next" },
  ];
  return (
    <ol aria-label="Order progress" className="relative space-y-0">
      {steps.map((s, i) => {
        const Icon = s.icon;
        const last = i === steps.length - 1;
        return (
          <li key={s.label} className="relative flex gap-4 pb-6 last:pb-0" aria-current={s.state === "current" ? "step" : undefined}>
            {!last && <span aria-hidden="true" className={cn("absolute left-[19px] top-10 h-[calc(100%-2.5rem)] w-0.5", steps[i + 1].state !== "upcoming" ? "bg-ready" : "bg-line-strong")} />}
            <span
              className={cn(
                "relative z-10 inline-flex size-10 shrink-0 items-center justify-center rounded-full border-2",
                s.state === "done" && "border-ready bg-ready text-white [[data-theme=dark]_&]:text-[#052e16]",
                s.state === "current" && "qf-pulse border-preparing bg-preparing-soft text-preparing-fg",
                s.state === "upcoming" && "border-line-strong bg-surface text-muted",
              )}
            >
              {s.state === "done" ? <Check className="size-5" strokeWidth={3} /> : <Icon className="size-5" />}
            </span>
            <div className="pt-1.5">
              <p className={cn("text-[15px] font-semibold", s.state === "upcoming" ? "text-muted" : "text-fg")}>{s.label}</p>
              <p className="text-sm text-muted">
                <span className="sr-only">{s.state === "done" ? "Completed. " : s.state === "current" ? "Current step. " : "Not yet. "}</span>
                {s.time}
              </p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
