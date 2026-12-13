"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/cn";
import { Button, IconButton } from "./button";
import { Input } from "./form";

function useDialog(open: boolean, onClose: () => void) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  const props = {
    ref,
    onClose,
    onMouseDown: (e: React.MouseEvent<HTMLDialogElement>) => {
      if (e.target === ref.current) onClose();
    },
  };
  return props;
}

const sizes = { sm: "max-w-sm", md: "max-w-lg", lg: "max-w-2xl", xl: "max-w-4xl" };

export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  size = "md",
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children?: ReactNode;
  footer?: ReactNode;
  size?: keyof typeof sizes;
}) {
  const id = useId();
  const dp = useDialog(open, onClose);
  return (
    <dialog {...dp} aria-labelledby={`${id}-t`} aria-describedby={description ? `${id}-d` : undefined} className="m-auto w-full bg-transparent p-4 backdrop:bg-black/50">
      {open && (
        <div className={cn("qf-rise mx-auto flex max-h-[90dvh] w-full flex-col rounded-2xl border border-line bg-elevated shadow-pop", sizes[size])}>
          <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-4">
            <div>
              <h2 id={`${id}-t`} className="text-lg font-semibold text-fg">{title}</h2>
              {description && <p id={`${id}-d`} className="mt-1 text-sm text-muted">{description}</p>}
            </div>
            <IconButton label="Close dialog" onClick={onClose} className="-mr-2 -mt-1">
              <X className="size-5" />
            </IconButton>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">{children}</div>
          {footer && <div className="flex flex-wrap justify-end gap-2 border-t border-line px-5 py-3.5">{footer}</div>}
        </div>
      )}
    </dialog>
  );
}

export function Drawer({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  width = "max-w-lg",
  side = "right",
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children?: ReactNode;
  footer?: ReactNode;
  width?: string;
  side?: "left" | "right";
}) {
  const id = useId();
  const dp = useDialog(open, onClose);
  const left = side === "left";
  return (
    <dialog {...dp} aria-labelledby={`${id}-t`} className={cn("my-0 h-dvh max-h-dvh w-full bg-transparent p-0", left ? "ml-0 mr-auto" : "ml-auto mr-0")}>
      {open && (
        <div className={cn("qf-slide-in flex h-dvh w-full flex-col border-line bg-elevated shadow-pop", left ? "mr-auto border-r" : "ml-auto border-l", width)}>
          <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-4">
            <div>
              <h2 id={`${id}-t`} className="text-lg font-semibold text-fg">{title}</h2>
              {description && <p className="mt-1 text-sm text-muted">{description}</p>}
            </div>
            <IconButton label="Close panel" onClick={onClose} className="-mr-2 -mt-1">
              <X className="size-5" />
            </IconButton>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">{children}</div>
          {footer && <div className="flex flex-wrap justify-end gap-2 border-t border-line px-5 py-3.5">{footer}</div>}
        </div>
      )}
    </dialog>
  );
}

export function ConfirmationDialog({
  open,
  onClose,
  title,
  description,
  confirmLabel,
  tone = "danger",
  onConfirm,
  requireText,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description: string;
  confirmLabel: string;
  tone?: "danger" | "primary";
  onConfirm: () => Promise<unknown> | unknown;
  /** Sensitive actions: user must type this phrase to enable the confirm button. */
  requireText?: string;
  children?: ReactNode;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [typed, setTyped] = useState("");
  // Reset the form each time the dialog opens (state adjusted during render, not in an effect).
  const [prevOpen, setPrevOpen] = useState(open);
  if (open !== prevOpen) {
    setPrevOpen(open);
    if (open) {
      setError(null);
      setTyped("");
    }
  }
  const run = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await onConfirm();
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Action failed. Try again.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal
      open={open}
      onClose={busy ? () => {} : onClose}
      title={title}
      description={description}
      size="sm"
      footer={
        <>
          <Button onClick={onClose} disabled={busy}>Cancel</Button>
          <Button variant={tone === "danger" ? "danger" : "primary"} onClick={run} loading={busy} disabled={requireText ? typed !== requireText : false}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      {children}
      {requireText && (
        <Input label={`Type "${requireText}" to confirm`} value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" />
      )}
      {error && <p role="alert" className="mt-3 text-sm text-error-fg">{error}</p>}
    </Modal>
  );
}

export function Tooltip({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  const id = useId();
  return (
    <span className={cn("group relative inline-flex", className)} aria-describedby={id}>
      {children}
      <span
        id={id}
        role="tooltip"
        className="pointer-events-none absolute bottom-full left-1/2 z-50 mb-2 hidden -translate-x-1/2 whitespace-nowrap rounded-md bg-fg px-2 py-1 text-xs font-medium text-bg shadow-pop group-focus-within:block group-hover:block"
      >
        {label}
      </span>
    </span>
  );
}

export interface MenuItem {
  label: string;
  onSelect: () => void;
  icon?: ReactNode;
  tone?: "danger";
  disabled?: boolean;
  separatorBefore?: boolean;
}

export function Dropdown({
  trigger,
  ariaLabel,
  items,
  align = "right",
  triggerClassName,
  header,
}: {
  trigger: ReactNode;
  ariaLabel: string;
  items: MenuItem[];
  align?: "left" | "right";
  triggerClassName?: string;
  header?: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const menuId = useId();
  const [pos, setPos] = useState<React.CSSProperties>({});

  useLayoutEffect(() => {
    if (!open || !btn.current) return;
    const r = btn.current.getBoundingClientRect();
    const below = window.innerHeight - r.bottom;
    const est = Math.min(items.length * 42 + 24 + (header ? 56 : 0), 320);
    const style: React.CSSProperties = { position: "fixed", maxHeight: "70dvh", overflowY: "auto" };
    if (below < est + 12 && r.top > below) style.bottom = window.innerHeight - r.top + 8;
    else style.top = r.bottom + 8;
    if (align === "right") style.right = Math.max(8, window.innerWidth - r.right);
    else style.left = Math.max(8, r.left);
    setPos(style);
  }, [open, align, items.length, header]);

  useEffect(() => {
    if (!open) return;
    const close = () => setOpen(false);
    window.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);
    return () => {
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("resize", close);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    wrap.current?.querySelector<HTMLElement>('[role="menuitem"]:not([disabled])')?.focus();
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      setOpen(false);
      btn.current?.focus();
    }
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const els = Array.from(wrap.current?.querySelectorAll<HTMLElement>('[role="menuitem"]:not([disabled])') ?? []);
      const i = els.indexOf(document.activeElement as HTMLElement);
      els[(i + (e.key === "ArrowDown" ? 1 : -1) + els.length) % els.length]?.focus();
    }
    if (e.key === "Tab") setOpen(false);
  };

  return (
    <div ref={wrap} className="relative inline-block" onKeyDown={onKey}>
      <button ref={btn} type="button" aria-label={ariaLabel} aria-haspopup="menu" aria-expanded={open} aria-controls={open ? menuId : undefined} onClick={() => setOpen((o) => !o)} className={triggerClassName}>
        {trigger}
      </button>
      {open && (
        <div id={menuId} role="menu" aria-label={ariaLabel} style={pos} className="qf-rise z-[60] min-w-52 rounded-xl border border-line bg-elevated p-1.5 shadow-pop">
          {header && <div className="border-b border-line px-3 pb-2.5 pt-1.5">{header}</div>}
          {items.map((it, i) => (
            <div key={i}>
              {it.separatorBefore && <div className="my-1 h-px bg-line" role="separator" />}
              <button
                type="button"
                role="menuitem"
                disabled={it.disabled}
                onClick={() => {
                  setOpen(false);
                  btn.current?.focus();
                  it.onSelect();
                }}
                className={cn(
                  "flex min-h-10 w-full items-center gap-2.5 rounded-lg px-3 text-left text-sm transition-colors hover:bg-neutral-soft focus-visible:bg-neutral-soft focus-visible:outline-none disabled:opacity-50",
                  it.tone === "danger" ? "text-error-fg" : "text-fg",
                )}
              >
                {it.icon && <span className="text-muted [&>svg]:size-4">{it.icon}</span>}
                {it.label}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
