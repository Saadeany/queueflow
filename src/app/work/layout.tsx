import type { ReactNode } from "react";
import { requirePageUser } from "@/lib/server/auth";
import { BranchProvider, SessionProvider } from "@/components/shell/contexts";
import { WorkShell } from "@/components/shell/work-shell";

export const dynamic = "force-dynamic";

export default async function WorkLayout({ children }: { children: ReactNode }) {
  const user = await requirePageUser(["employee", "owner"]);
  return (
    <SessionProvider user={user}>
      <BranchProvider allowAll={false} storageKey="qf-branch-work">
        <WorkShell>{children}</WorkShell>
      </BranchProvider>
    </SessionProvider>
  );
}
