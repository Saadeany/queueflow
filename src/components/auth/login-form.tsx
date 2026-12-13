"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { MonitorSmartphone, Smartphone, UserCog } from "lucide-react";
import { AuthHeading, AuthShell } from "./auth-shell";
import { Button } from "@/components/ui/button";
import { Input, PasswordInput } from "@/components/ui/form";
import { NotificationBanner, PreviewBadge } from "@/components/ui/feedback";
import { post, ApiError } from "@/lib/api";

const schema = z.object({
  email: z.string().min(1, "Enter your email address.").email("Enter a valid email address."),
  password: z.string().min(1, "Enter your password."),
});
type Values = z.infer<typeof schema>;

const DEMO = [
  { label: "Employee — Sara (Cashier)", email: "sara@dailygrind.example" },
  { label: "Manager — Ahmed (3 branches)", email: "ahmed@dailygrind.example" },
  { label: "Shop owner — Layla", email: "owner@dailygrind.example" },
  { label: "Super admin — Nadia", email: "admin@queueflow.io" },
];

export function LoginForm({ showDemo = false }: { showDemo?: boolean }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { email: "", password: "" } });

  const onSubmit = async (v: Values) => {
    setError(null);
    try {
      const r = await post<{ redirect: string }>("/api/auth/login", v);
      router.push(r.redirect);
      router.refresh();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Couldn't sign in. Try again.");
    }
  };

  return (
    <AuthShell>
      <AuthHeading title="Sign in to QueueFlow" description="Use the email and password from your invitation." />
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        {error && <NotificationBanner tone="error" title="Couldn't sign in">{error}</NotificationBanner>}
        <Input label="Email" type="email" autoComplete="username" inputMode="email" error={errors.email?.message} {...register("email")} />
        <PasswordInput label="Password" autoComplete="current-password" error={errors.password?.message} {...register("password")} />
        <div className="flex justify-end">
          <Link href="/forgot-password" className="text-sm font-medium text-primary-text hover:underline">
            Forgot password?
          </Link>
        </div>
        <Button type="submit" variant="primary" size="lg" className="w-full" loading={isSubmitting}>
          {isSubmitting ? "Signing in…" : "Sign in"}
        </Button>
      </form>
      <p className="mt-4 text-center text-sm text-muted">
        QueueFlow is invitation-only. Ask your QueueFlow contact for an invitation link.
      </p>

      {showDemo && (
        <section aria-labelledby="demo-h" className="mt-8 rounded-2xl border border-dashed border-line-strong p-4">
          <div className="mb-3 flex items-center gap-2">
            <h2 id="demo-h" className="text-sm font-semibold text-fg">Try the demo</h2>
            <PreviewBadge>Demo only</PreviewBadge>
          </div>
          <p className="mb-3 text-xs text-muted">
            Demo password: <code className="rounded bg-neutral-soft px-1 py-0.5 font-mono">queueflow-demo</code>. Pick an account to fill the form.
          </p>
          <div className="grid gap-1.5">
            {DEMO.map((d) => (
              <button
                key={d.email}
                type="button"
                onClick={() => {
                  setValue("email", d.email, { shouldValidate: true });
                  setValue("password", "queueflow-demo", { shouldValidate: true });
                }}
                className="flex min-h-11 items-center gap-2 rounded-lg border border-line px-3 text-left text-sm text-fg hover:bg-neutral-soft"
              >
                <UserCog className="size-4 text-muted" aria-hidden="true" />
                {d.label}
              </button>
            ))}
          </div>
          <div className="mt-3 grid gap-1.5 sm:grid-cols-2">
            <a href="/api/demo/display?branch=downtown" target="_blank" rel="noreferrer" className="flex min-h-11 items-center gap-2 rounded-lg border border-line px-3 text-sm text-fg hover:bg-neutral-soft">
              <MonitorSmartphone className="size-4 text-muted" aria-hidden="true" /> Open QR display
            </a>
            <a href="/api/demo/track?order=A-1046" target="_blank" rel="noreferrer" className="flex min-h-11 items-center gap-2 rounded-lg border border-line px-3 text-sm text-fg hover:bg-neutral-soft">
              <Smartphone className="size-4 text-muted" aria-hidden="true" /> Customer view (A-1046)
            </a>
          </div>
          <p className="mt-3 text-xs text-muted">
            Invitation states: {" "}
            {[["valid", "demo-valid"], ["expired", "demo-expired"], ["revoked", "demo-revoked"], ["accepted", "demo-accepted"], ["invalid", "nope"]].map(([l, t], i) => (
              <span key={t}>
                {i > 0 && " · "}
                <Link href={`/invite/${t}`} className="font-medium text-primary-text hover:underline">{l}</Link>
              </span>
            ))}
          </p>
        </section>
      )}
    </AuthShell>
  );
}
