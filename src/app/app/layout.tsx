import type { ReactNode } from "react";
import { requirePageUser } from "@/lib/server/auth";
import { BranchProvider, SessionProvider } from "@/components/shell/contexts";
import { OwnerShell } from "@/components/shell/nav-shells";

export const dynamic = "force-dynamic";

export default async function OwnerLayout({ children }: { children: ReactNode }) {
  const user = await requirePageUser(["owner"]);
  return (
    <SessionProvider user={user}>
      <BranchProvider allowAll storageKey="qf-branch-owner">
        <OwnerShell>{children}</OwnerShell>
      </BranchProvider>
    </SessionProvider>
  );
}
