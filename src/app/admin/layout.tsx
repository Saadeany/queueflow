import type { ReactNode } from "react";
import { requirePageUser } from "@/lib/server/auth";
import { SessionProvider } from "@/components/shell/contexts";
import { AdminShell } from "@/components/shell/nav-shells";
import { NotificationBanner } from "@/components/ui/feedback";

export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const user = await requirePageUser(["super_admin"]);
  return (
    <SessionProvider user={user}>
      <AdminShell>
        <NotificationBanner className="mb-6" tone="info" title="Preview data">
          Tenants, invitations, licenses, payments and support on these screens use mock data held in memory and reset on reload. They are not connected to production services.
        </NotificationBanner>
        {children}
      </AdminShell>
    </SessionProvider>
  );
}
