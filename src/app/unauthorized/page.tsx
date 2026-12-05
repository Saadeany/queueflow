import type { Metadata } from "next";
import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { AuthShell } from "@/components/auth/auth-shell";
import { buttonClass } from "@/components/ui/button";
import { getSessionState, homeFor } from "@/lib/server/auth";

export const metadata: Metadata = { title: "Unauthorized" };
export const dynamic = "force-dynamic";

export default async function Page() {
  const s = await getSessionState();
  const home = s.status === "ok" ? homeFor(s.user.role) : "/login";
  return (
    <AuthShell>
      <div className="text-center">
        <span className="mx-auto mb-4 inline-flex size-12 items-center justify-center rounded-full bg-error-soft text-error-fg"><ShieldAlert className="size-6" /></span>
        <h1 className="text-2xl font-semibold text-fg">You don&apos;t have access to this area</h1>
        <p className="mx-auto mt-2 max-w-sm text-sm text-muted">Your account role doesn&apos;t include this section. If you need access, ask your business owner or QueueFlow administrator. This attempt isn&apos;t shared with anyone else.</p>
        <Link href={home} className={buttonClass({ variant: "primary", size: "lg", className: "mt-6" })}>{s.status === "ok" ? "Go to my workspace" : "Sign in"}</Link>
      </div>
    </AuthShell>
  );
}
