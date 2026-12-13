"use client";

import type { ReactNode } from "react";
import { BarChart3, Building2, CreditCard, FileClock, KeyRound, LayoutDashboard, LifeBuoy, Mail, MonitorSmartphone, Receipt, Settings, Store, Users } from "lucide-react";
import { AppShell, type NavItem } from "./app-shell";
import { useSession } from "./contexts";

const OWNER_NAV: NavItem[] = [
  { href: "/app", label: "Overview", icon: LayoutDashboard, exact: true },
  { href: "/app/branches", label: "Branches", icon: Store },
  { href: "/app/team", label: "Team", icon: Users },
  { href: "/app/displays", label: "Displays", icon: MonitorSmartphone },
  { href: "/app/orders", label: "Orders", icon: Receipt },
  { href: "/app/analytics", label: "Analytics", icon: BarChart3 },
  { href: "/app/settings", label: "Settings", icon: Settings },
];

const ADMIN_NAV: NavItem[] = [
  { href: "/admin", label: "Overview", icon: LayoutDashboard, exact: true },
  { href: "/admin/tenants", label: "Tenants", icon: Building2 },
  { href: "/admin/invitations", label: "Invitations", icon: Mail },
  { href: "/admin/licenses", label: "Licenses", icon: KeyRound },
  { href: "/admin/payments", label: "Payments", icon: CreditCard },
  { href: "/admin/analytics", label: "Analytics", icon: BarChart3 },
  { href: "/admin/audit-logs", label: "Audit Logs", icon: FileClock },
  { href: "/admin/support", label: "Support", icon: LifeBuoy },
  { href: "/admin/settings", label: "Platform Settings", icon: Settings },
];

export function OwnerShell({ children }: { children: ReactNode }) {
  const user = useSession();
  return (
    <AppShell nav={OWNER_NAV} badge={user.tenantName ?? "Business"} branchSelector>
      {children}
    </AppShell>
  );
}

export function AdminShell({ children }: { children: ReactNode }) {
  return (
    <AppShell nav={ADMIN_NAV} badge="Platform admin">
      {children}
    </AppShell>
  );
}
