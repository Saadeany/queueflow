"use client";

import { useState } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ArrowLeft, CheckCircle2, MailCheck, TimerOff } from "lucide-react";
import { AuthHeading, AuthShell } from "./auth-shell";
import { Button, buttonClass } from "@/components/ui/button";
import { Input, PasswordInput } from "@/components/ui/form";
import { NotificationBanner } from "@/components/ui/feedback";

export const passwordRules = z
  .string()
  .min(10, "Use at least 10 characters.")
  .regex(/[A-Z]/, "Include an uppercase letter.")
  .regex(/[0-9]/, "Include a number.");

const forgotSchema = z.object({ email: z.string().min(1, "Enter your email address.").email("Enter a valid email address.") });

export function ForgotPassword() {
  const [sent, setSent] = useState<string | null>(null);
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<{ email: string }>({ resolver: zodResolver(forgotSchema) });
  return (
    <AuthShell>
      {sent ? (
        <div className="text-center">
          <span className="mx-auto mb-4 inline-flex size-12 items-center justify-center rounded-full bg-primary-soft text-primary-text"><MailCheck className="size-6" /></span>
          <h1 className="text-2xl font-semibold text-fg">Check your email</h1>
          <p className="mt-2 text-sm text-muted">If an account exists for <strong className="text-fg">{sent}</strong>, we&apos;ve sent a link to reset your password. It expires in 30 minutes.</p>
          <NotificationBanner className="mt-5 text-left" tone="warning" title="Preview build">
            No email provider is configured here, so nothing was sent. Use the demo link below to continue.
          </NotificationBanner>
          <div className="mt-5 grid gap-2">
            <Link href="/reset-password?token=demo" className={buttonClass({ variant: "primary" })}>Open demo reset link</Link>
            <Link href="/login" className={buttonClass({ variant: "ghost" })}>Back to sign in</Link>
          </div>
        </div>
      ) : (
        <>
          <AuthHeading title="Forgot your password?" description="Enter your email and we'll send you a reset link." />
          <form noValidate className="space-y-4" onSubmit={handleSubmit(async (v) => { await new Promise((r) => setTimeout(r, 600)); setSent(v.email); })}>
            <Input label="Email" type="email" autoComplete="email" error={errors.email?.message} {...register("email")} />
            <Button type="submit" variant="primary" size="lg" className="w-full" loading={isSubmitting}>Send reset link</Button>
            <Link href="/login" className={buttonClass({ variant: "ghost", className: "w-full" })}><ArrowLeft className="size-4" /> Back to sign in</Link>
          </form>
        </>
      )}
    </AuthShell>
  );
}

const resetSchema = z
  .object({ password: passwordRules, confirm: z.string() })
  .refine((v) => v.password === v.confirm, { path: ["confirm"], message: "Passwords don't match." });

export function ResetPassword({ token }: { token: string | null }) {
  const [done, setDone] = useState(false);
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<z.infer<typeof resetSchema>>({ resolver: zodResolver(resetSchema) });
  if (!token || token === "expired") {
    return (
      <AuthShell>
        <div className="text-center">
          <span className="mx-auto mb-4 inline-flex size-12 items-center justify-center rounded-full bg-error-soft text-error-fg"><TimerOff className="size-6" /></span>
          <h1 className="text-2xl font-semibold text-fg">This reset link has expired</h1>
          <p className="mt-2 text-sm text-muted">Reset links work once and expire after 30 minutes. Request a new one.</p>
          <Link href="/forgot-password" className={buttonClass({ variant: "primary", className: "mt-6" })}>Request a new link</Link>
        </div>
      </AuthShell>
    );
  }
  return (
    <AuthShell>
      {done ? (
        <div className="text-center">
          <span className="mx-auto mb-4 inline-flex size-12 items-center justify-center rounded-full bg-ready-soft text-ready-fg"><CheckCircle2 className="size-6" /></span>
          <h1 className="text-2xl font-semibold text-fg">Password updated</h1>
          <p className="mt-2 text-sm text-muted">Preview build: the demo accounts keep the password <code className="font-mono">queueflow-demo</code>.</p>
          <Link href="/login" className={buttonClass({ variant: "primary", className: "mt-6" })}>Continue to sign in</Link>
        </div>
      ) : (
        <>
          <AuthHeading title="Set a new password" description="Choose a strong password you don't use elsewhere." />
          <form noValidate className="space-y-4" onSubmit={handleSubmit(async () => { await new Promise((r) => setTimeout(r, 600)); setDone(true); })}>
            <PasswordInput label="New password" autoComplete="new-password" hint="At least 10 characters, with an uppercase letter and a number." error={errors.password?.message} {...register("password")} />
            <PasswordInput label="Confirm password" autoComplete="new-password" error={errors.confirm?.message} {...register("confirm")} />
            <Button type="submit" variant="primary" size="lg" className="w-full" loading={isSubmitting}>Update password</Button>
          </form>
        </>
      )}
    </AuthShell>
  );
}
