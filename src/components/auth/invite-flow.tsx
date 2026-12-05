"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Ban, CheckCircle2, LinkIcon, TimerOff, UserCheck, type LucideIcon } from "lucide-react";
import { AuthHeading, AuthShell } from "./auth-shell";
import { passwordRules } from "./password-flows";
import { Button, buttonClass } from "@/components/ui/button";
import { Checkbox, Input, PasswordInput } from "@/components/ui/form";
import { NotificationBanner, PreviewBadge } from "@/components/ui/feedback";
import { Card } from "@/components/ui/data";
import { BrandMonogram } from "@/components/brand/logo";

export type InviteState = "valid" | "expired" | "revoked" | "accepted" | "invalid";

const MESSAGES: Record<Exclude<InviteState, "valid">, { icon: LucideIcon; title: string; body: string; tone: string }> = {
  expired: { icon: TimerOff, title: "This invitation has expired", body: "Invitations are valid for 7 days. Ask your QueueFlow contact to send a new one.", tone: "bg-preparing-soft text-preparing-fg" },
  revoked: { icon: Ban, title: "This invitation was revoked", body: "The sender cancelled this invitation. Contact QueueFlow if you think this is a mistake.", tone: "bg-error-soft text-error-fg" },
  accepted: { icon: UserCheck, title: "Invitation already accepted", body: "An account has already been created from this link. Sign in to continue.", tone: "bg-ready-soft text-ready-fg" },
  invalid: { icon: LinkIcon, title: "This invitation link isn't valid", body: "Check that you copied the full link from your email, or ask for a new invitation.", tone: "bg-neutral-soft text-muted" },
};

const schema = z
  .object({
    name: z.string().trim().min(2, "Enter your full name."),
    password: passwordRules,
    confirm: z.string(),
    terms: z.boolean().refine((v) => v, "You must accept the terms to continue."),
  })
  .refine((v) => v.password === v.confirm, { path: ["confirm"], message: "Passwords don't match." });
type Values = z.infer<typeof schema>;

export function InviteFlow({ state }: { state: InviteState }) {
  const router = useRouter();
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { name: "", password: "", confirm: "", terms: false },
  });

  if (state !== "valid") {
    const m = MESSAGES[state];
    const Icon = m.icon;
    return (
      <AuthShell>
        <div className="text-center">
          <span className={`mx-auto mb-4 inline-flex size-12 items-center justify-center rounded-full ${m.tone}`}><Icon className="size-6" aria-hidden="true" /></span>
          <h1 className="text-2xl font-semibold text-fg">{m.title}</h1>
          <p className="mx-auto mt-2 max-w-sm text-sm text-muted">{m.body}</p>
          <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
            {state === "accepted" && <Link href="/login" className={buttonClass({ variant: "primary" })}>Sign in</Link>}
            <a href="mailto:support@queueflow.example" className={buttonClass({ variant: state === "accepted" ? "secondary" : "primary" })}>Contact support</a>
          </div>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell>
      <div className="mb-2 flex items-center gap-2"><PreviewBadge>Preview — account creation is mocked</PreviewBadge></div>
      <AuthHeading title="You've been invited to QueueFlow" description="Review your business details, then create your owner account." />
      <Card className="mb-6 flex items-center gap-4 p-4">
        <BrandMonogram name="Nile Roasters" color="#0F766E" className="size-12" />
        <div className="min-w-0 text-sm">
          <p className="font-semibold text-fg">Nile Roasters</p>
          <p className="text-muted">Owner: maya@nileroasters.example</p>
          <p className="text-muted">Lifetime license · up to 3 branches</p>
        </div>
      </Card>
      <form noValidate className="space-y-4" onSubmit={handleSubmit(async (v) => { localStorage.setItem("qf-onboarding-owner", v.name); await new Promise((r) => setTimeout(r, 600)); router.push("/onboarding"); })}>
        <Input label="Full name" autoComplete="name" error={errors.name?.message} {...register("name")} />
        <Input label="Email" value="maya@nileroasters.example" readOnly disabled hint="Your email is set by the invitation." />
        <PasswordInput label="Password" autoComplete="new-password" hint="At least 10 characters, with an uppercase letter and a number." error={errors.password?.message} {...register("password")} />
        <PasswordInput label="Confirm password" autoComplete="new-password" error={errors.confirm?.message} {...register("confirm")} />
        <div>
          <Checkbox label={<>I accept the <a href="#" onClick={(e) => e.preventDefault()} className="font-medium text-primary-text underline">Terms of Service</a> and <a href="#" onClick={(e) => e.preventDefault()} className="font-medium text-primary-text underline">Privacy Policy</a>.</>} {...register("terms")} />
          {errors.terms && <p role="alert" className="mt-1.5 text-xs text-error-fg">{errors.terms.message}</p>}
        </div>
        <Button type="submit" variant="primary" size="lg" className="w-full" loading={isSubmitting} icon={<CheckCircle2 className="size-5" />}>Create account</Button>
      </form>
      <NotificationBanner className="mt-5" title="Secure by design" tone="info">Your invitation link works once and is recorded in the platform audit log.</NotificationBanner>
    </AuthShell>
  );
}
