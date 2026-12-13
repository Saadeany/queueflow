"use client";

import { useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { KeyRound, LogOut, MapPin, Moon, Sun, User, Wifi, WifiOff } from "lucide-react";
import { IconButton } from "@/components/ui/button";
import { Dropdown } from "@/components/ui/overlay";
import { Tooltip } from "@/components/ui/overlay";
import { cn } from "@/lib/cn";
import { initials } from "@/lib/format";
import { api } from "@/lib/api";
import { ChangePasswordModal } from "./change-password";
import { useBranch, useSession } from "./contexts";

// The theme lives on <html data-theme>; subscribe to it instead of mirroring it into state.
function subscribeTheme(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  return () => observer.disconnect();
}

export function ThemeSwitcher() {
  const theme = useSyncExternalStore<"light" | "dark">(
    subscribeTheme,
    () => (document.documentElement.dataset.theme === "dark" ? "dark" : "light"),
    () => "light",
  );
  const toggle = () => {
    const next = theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem("qf-theme", next);
    } catch {}
  };
  return (
    <Tooltip label={theme === "dark" ? "Light theme" : "Dark theme"}>
      <IconButton label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"} onClick={toggle} aria-pressed={theme === "dark"}>
        {theme === "dark" ? <Sun className="size-5" /> : <Moon className="size-5" />}
      </IconButton>
    </Tooltip>
  );
}

export function UserMenu({ accountHref }: { accountHref?: string }) {
  const user = useSession();
  const router = useRouter();
  const [pwOpen, setPwOpen] = useState(false);
  return (
    <>
      <Dropdown
        ariaLabel="Account menu"
        triggerClassName="flex min-h-11 items-center gap-2.5 rounded-lg px-1.5 hover:bg-neutral-soft"
        trigger={
          <>
            <span className="inline-flex size-8 items-center justify-center rounded-full bg-primary-soft text-xs font-semibold text-primary-text" aria-hidden="true">
              {initials(user.name)}
            </span>
            <span className="hidden text-left leading-tight sm:block">
              <span className="block text-sm font-medium text-fg">{user.name}</span>
              <span className="block text-xs text-muted">{user.jobTitle}</span>
            </span>
          </>
        }
        header={
          <div>
            <p className="text-sm font-semibold text-fg">{user.name}</p>
            <p className="text-xs text-muted">{user.email}</p>
          </div>
        }
        items={[
          ...(accountHref ? [{ label: "Account", icon: <User />, onSelect: () => router.push(accountHref) }] : []),
          { label: "Change password", icon: <KeyRound />, onSelect: () => setPwOpen(true), separatorBefore: !!accountHref },
          {
            label: "Sign out",
            icon: <LogOut />,
            onSelect: async () => {
              await api("/api/auth/logout", { method: "POST" }).catch(() => {});
              router.push("/login");
              router.refresh();
            },
            separatorBefore: true,
          },
        ]}
      />
      <ChangePasswordModal open={pwOpen} onClose={() => setPwOpen(false)} />
    </>
  );
}

export function BranchSelector({ className }: { className?: string }) {
  const { branches, selected, setSelected, allowAll, loading } = useBranch();
  return (
    <div className={cn("relative inline-flex items-center", className)}>
      <MapPin className="pointer-events-none absolute left-3 size-4 text-muted" aria-hidden="true" />
      <select
        aria-label="Branch"
        value={String(selected)}
        disabled={loading}
        onChange={(e) => setSelected(e.target.value === "all" ? "all" : Number(e.target.value))}
        className="min-h-11 max-w-[11rem] appearance-none rounded-lg border border-line-strong bg-surface py-0 pl-9 pr-8 text-sm font-medium text-fg shadow-card hover:bg-neutral-soft disabled:opacity-60 sm:max-w-none"
      >
        {allowAll && <option value="all">All branches</option>}
        {branches.map((b) => (
          <option key={b.id} value={b.id}>
            {b.name}
            {b.status === "inactive" ? " (inactive)" : ""}
          </option>
        ))}
      </select>
      <svg className="pointer-events-none absolute right-3 size-3 text-muted" viewBox="0 0 12 12" aria-hidden="true">
        <path d="M2 4l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </div>
  );
}

export function LiveStatus() {
  const { connection } = useBranch();
  const live = connection === "live";
  return (
    <span
      role="status"
      className={cn(
        "inline-flex min-h-8 items-center gap-1.5 rounded-full px-2.5 text-xs font-semibold",
        live ? "bg-ready-soft text-ready-fg" : connection === "offline" ? "bg-error-soft text-error-fg" : "bg-preparing-soft text-preparing-fg",
      )}
    >
      {live ? <Wifi className="size-3.5" aria-hidden="true" /> : <WifiOff className="size-3.5" aria-hidden="true" />}
      <span className={cn("hidden sm:inline")}>{live ? "Live" : connection === "offline" ? "Offline" : "Reconnecting…"}</span>
      <span className="sm:hidden">{live ? "Live" : connection === "offline" ? "Off" : "…"}</span>
    </span>
  );
}
