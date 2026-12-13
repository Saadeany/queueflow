"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ClipboardList, History, UserCircle } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { cn } from "@/lib/cn";
import { useSession } from "./contexts";
import { BranchSelector, LiveStatus, ThemeSwitcher, UserMenu } from "./controls";

export function WorkShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const user = useSession();
  const nav = [
    { href: "/work", label: "Operations", icon: ClipboardList, exact: true },
    ...(user.canViewHistory ? [{ href: "/work/history", label: "Order History", icon: History, exact: false }] : []),
    { href: "/work/account", label: "Account", icon: UserCircle, exact: false },
  ];
  const active = (n: (typeof nav)[number]) => (n.exact ? pathname === n.href : pathname.startsWith(n.href));
  return (
    <div className="min-h-dvh pb-20 md:pb-0">
      <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b border-line bg-surface/95 px-3 backdrop-blur sm:gap-4 sm:px-5">
        <Link href="/work" aria-label="QueueFlow operations home" className="shrink-0">
          <span className="hidden sm:block"><Logo /></span>
          <span className="sm:hidden"><Logo compact /></span>
        </Link>
        <nav aria-label="Main" className="ml-2 hidden items-center gap-1 md:flex">
          {nav.map((n) => (
            <Link key={n.href} href={n.href} aria-current={active(n) ? "page" : undefined} className={cn("inline-flex min-h-11 items-center rounded-lg px-3.5 text-sm font-medium", active(n) ? "bg-primary-soft text-primary-text" : "text-muted hover:bg-neutral-soft hover:text-fg")}>
              {n.label}
            </Link>
          ))}
        </nav>
        <BranchSelector className="ml-auto md:ml-4" />
        <div className="flex items-center gap-1 sm:gap-2 md:ml-auto">
          <LiveStatus />
          <ThemeSwitcher />
          <UserMenu accountHref="/work/account" />
        </div>
      </header>
      <main id="main" className="mx-auto w-full max-w-7xl px-3 py-4 sm:px-5 sm:py-6">
        {children}
      </main>
      <nav aria-label="Primary mobile" className="fixed inset-x-0 bottom-0 z-30 grid border-t border-line bg-surface md:hidden" style={{ gridTemplateColumns: `repeat(${nav.length}, 1fr)`, paddingBottom: "env(safe-area-inset-bottom)" }}>
        {nav.map((n) => {
          const Icon = n.icon;
          return (
            <Link key={n.href} href={n.href} aria-current={active(n) ? "page" : undefined} className={cn("flex min-h-16 flex-col items-center justify-center gap-1 text-xs font-medium", active(n) ? "text-primary-text" : "text-muted")}>
              <Icon className="size-6" aria-hidden="true" />
              {n.label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
