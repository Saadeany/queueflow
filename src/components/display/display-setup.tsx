"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { MonitorSmartphone } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/form";
import { Card } from "@/components/ui/data";

export function DisplaySetup() {
  const router = useRouter();
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | undefined>();
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const m = value.trim().match(/(qfd_[A-Za-z0-9_-]+)/);
    if (!m) return setError("That doesn't look like a QueueFlow display link. Copy it again from Displays → Setup.");
    router.push(`/display/${m[1]}`);
  };
  return (
    <main id="main" className="grid min-h-dvh place-items-center px-4 py-10">
      <Card className="w-full max-w-lg p-6 sm:p-8">
        <Logo />
        <span className="mt-6 inline-flex size-12 items-center justify-center rounded-xl bg-primary-soft text-primary-text"><MonitorSmartphone className="size-6" /></span>
        <h1 className="mt-4 text-2xl font-semibold text-fg">Set up a customer display</h1>
        <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-sm text-muted">
          <li>In the owner portal, open <strong className="text-fg">Displays</strong> and register this device.</li>
          <li>Copy the one-time setup link shown after registration.</li>
          <li>Paste it below. This device will then show QR codes for its branch.</li>
        </ol>
        <form onSubmit={submit} className="mt-6 space-y-4" noValidate>
          <Input label="Setup link" placeholder="https://…/display/qfd_…" value={value} onChange={(e) => { setValue(e.target.value); setError(undefined); }} error={error} autoComplete="off" />
          <Button type="submit" variant="primary" size="lg" className="w-full">Start display</Button>
        </form>
        <p className="mt-4 text-xs text-muted">Displays can only show QR codes. They can&apos;t open the employee or owner tools, and owners can revoke them at any time.</p>
      </Card>
    </main>
  );
}
