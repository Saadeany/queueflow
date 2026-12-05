import type { Metadata } from "next";
import Link from "next/link";
import { Clock } from "lucide-react";
import { AuthShell } from "@/components/auth/auth-shell";
import { buttonClass } from "@/components/ui/button";

export const metadata: Metadata = { title: "Session expired" };

export default function Page() {
  return (
    <AuthShell>
      <div className="text-center">
        <span className="mx-auto mb-4 inline-flex size-12 items-center justify-center rounded-full bg-preparing-soft text-preparing-fg"><Clock className="size-6" /></span>
        <h1 className="text-2xl font-semibold text-fg">Your session has expired</h1>
        <p className="mx-auto mt-2 max-w-sm text-sm text-muted">For your security, QueueFlow signs you out after a period of inactivity. Sign in again to pick up where you left off.</p>
        <Link href="/login" className={buttonClass({ variant: "primary", size: "lg", className: "mt-6" })}>Sign in again</Link>
      </div>
    </AuthShell>
  );
}
