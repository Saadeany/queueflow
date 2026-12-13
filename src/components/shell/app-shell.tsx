"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, type LucideIcon } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { IconButton } from "@/components/ui/button";
import { Drawer } from "@/components/ui/overlay";
import { cn } from "@/lib/cn";
import { BranchSelector, LiveStatus, ThemeSwitcher, UserMenu } from "./controls";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  exact?: boolean;
}

function isActive(pathname: string, item: NavItem) {
  return item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(item.href + "/");
}

export function AppSidebar({ nav, badge, onNavigate }: { nav: NavItem[]; badge: string; onNavigate?: () => void }) {
  const pathname = usePathname();
  return (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center border-b border-line px-5">
        <Link href={nav[0].href} onClick={onNavigate} aria-label="QueueFlow home">
          <Logo />
        </Link>
      </div>
      <p className="px-5 pb-2 pt-5 text-[11px] font-semibold uppercase tracking-wider text-muted">{badge}</p>
      <nav aria-label="Main" className="flex-1 space-y-0.5 overflow-y-auto px-3 pb-4">
        {nav.map((item) => {
          const active = isActive(pathname, item);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors",
                active ? "bg-primary-soft text-primary-text" : "text-muted hover:bg-neutral-soft hover:text-fg",
              )}
            >
              <Icon className="size-[18px]" aria-hidden="true" />
              {item.label}
            </Link>
          );
        })}
      </nav>
      <div className="border-t border-line p-4 text-xs text-muted">QueueFlow · v1.0 preview</div>
    </div>
  );
}

export function Topbar({ onMenu, branchSelector, accountHref }: { onMenu: () => void; branchSelector?: boolean; accountHref?: string }) {
  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-2 border-b border-line bg-surface/95 px-3 backdrop-blur sm:px-6">
      <IconButton label="Open navigation" onClick={onMenu} className="lg:hidden">
        <Menu className="size-5" />
      </IconButton>
      <div className="lg:hidden">
        <Logo compact />
      </div>
      {branchSelector && <BranchSelector className="ml-1" />}
      <div className="ml-auto flex items-center gap-1 sm:gap-2">
        {branchSelector && <LiveStatus />}
        <ThemeSwitcher />
        <UserMenu accountHref={accountHref} />
      </div>
    </header>
  );
}

export function AppShell({ nav, badge, branchSelector, accountHref, children }: { nav: NavItem[]; badge: string; branchSelector?: boolean; accountHref?: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  // Close the mobile drawer whenever the route changes (state adjusted during render, not in an effect).
  const [prevPath, setPrevPath] = useState(pathname);
  if (pathname !== prevPath) {
    setPrevPath(pathname);
    setOpen(false);
  }
  return (
    <div className="min-h-dvh">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 border-r border-line bg-surface lg:block">
        <AppSidebar nav={nav} badge={badge} />
      </aside>
      <Drawer open={open} onClose={() => setOpen(false)} title="Navigation" side="left" width="max-w-xs">
        <div className="-mx-5 -my-4 h-[calc(100dvh-5rem)]">
          <AppSidebar nav={nav} badge={badge} onNavigate={() => setOpen(false)} />
        </div>
      </Drawer>
      <div className="lg:pl-64">
        <Topbar onMenu={() => setOpen(true)} branchSelector={branchSelector} accountHref={accountHref} />
        <main id="main" className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 sm:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}

export function PageHeader({ title, description, actions, badge }: { title: string; description?: string; actions?: ReactNode; badge?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <div className="flex items-center gap-3">
          <h1 className="text-2xl font-semibold tracking-tight text-fg">{title}</h1>
          {badge}
        </div>
        {description && <p className="mt-1 max-w-2xl text-sm text-muted">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}
